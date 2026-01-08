import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/complaints/StatusBadge';
import { ArrowLeft, Send, CheckCircle, Clock, AlertTriangle, User, MoreVertical, MessageSquare, Paperclip, Star, AlertCircle, Shield } from 'lucide-react';

const SLATimer = ({ deadline, status }) => {
    if (status === 'Resolved' || status === 'Closed') return null;

    const calculateTimeLeft = () => {
        const difference = +new Date(deadline) - +new Date();
        return difference > 0 ? difference : 0;
    };

    const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(calculateTimeLeft());
        }, 60000); // Update every minute
        return () => clearInterval(timer);
    }, [deadline]);

    const hours = Math.floor((timeLeft / (1000 * 60 * 60)));
    const minutes = Math.floor((timeLeft / 1000 / 60) % 60);

    const isBreached = timeLeft <= 0;

    return (
        <div className={`rounded-xl p-4 border ${isBreached ? 'bg-red-50 border-red-200' : 'bg-indigo-50 border-indigo-200'} mb-6`}>
            <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isBreached ? 'bg-red-100 text-red-600' : 'bg-indigo-100 text-indigo-600'}`}>
                    <Clock size={20} />
                </div>
                <div>
                    <h4 className={`text-sm font-bold ${isBreached ? 'text-red-900' : 'text-indigo-900'}`}>
                        {isBreached ? 'SLA Breached' : 'SLA Deadline'}
                    </h4>
                    <p className={`text-xs font-medium ${isBreached ? 'text-red-600' : 'text-indigo-600'}`}>
                        {isBreached
                            ? `Overdue by ${Math.abs(hours)}h ${Math.abs(minutes)}m`
                            : `Due in ${hours}h ${minutes}m`
                        }
                    </p>
                </div>
            </div>
        </div>
    );
};

const FeedbackForm = ({ complaintId, onSubmit }) => {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        await onSubmit({ complaintId, rating, comment });
        setSubmitted(true);
    };

    if (submitted) return (
        <div className="bg-green-50 p-6 rounded-2xl border border-green-100 text-center">
            <div className="inline-flex p-3 rounded-full bg-green-100 text-green-600 mb-3">
                <CheckCircle size={24} />
            </div>
            <h3 className="text-lg font-bold text-green-900">Thank you!</h3>
            <p className="text-green-700">Your feedback helps us improve.</p>
        </div>
    );

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 opacity-0 animate-[fadeIn_0.5s_ease-out_forwards]" style={{ animationDelay: '0.2s' }}>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Rate your experience</h3>
            <p className="text-sm text-gray-500 mb-4">How satisfied are you with the resolution?</p>

            <form onSubmit={handleSubmit}>
                <div className="flex gap-2 mb-4 justify-center">
                    {[1, 2, 3, 4, 5].map((star) => (
                        <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            className={`p-2 transition-transform hover:scale-110 ${star <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                        >
                            <Star size={28} fill={star <= rating ? "currentColor" : "none"} />
                        </button>
                    ))}
                </div>

                <textarea
                    className="w-full border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white transition-colors mb-4"
                    rows={3}
                    placeholder="Any additional comments?"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required
                />

                <button
                    disabled={rating === 0}
                    type="submit"
                    className="w-full py-2 bg-indigo-600 text-white rounded-lg font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                    Submit Feedback
                </button>
            </form>
        </div>
    );
};


const TicketDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [complaint, setComplaint] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchComplaint = async () => {
        try {
            const data = await api.getComplaintById(id);
            setComplaint(data);
        } catch (err) {
            console.error('Complaint not found');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (complaint && complaint.sla_deadline && complaint.status !== 'Resolved' && complaint.status !== 'Closed') {
            const isBreached = new Date(complaint.sla_deadline) <= new Date();
            if (isBreached) {
                api.triggerSLAWarning(id, user.id).then(() => fetchComplaint());
            }
        }
    }, [complaint?.sla_deadline]);

    useEffect(() => {
        fetchComplaint();

        // REAL-TIME SUBSCRIPTION
        const channel = supabase
            .channel('public:complaints')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'complaints', filter: `id=eq.${id}` },
                (payload) => {
                    console.log('Real-time update received!', payload);
                    fetchComplaint(); // Refresh data on change
                }
            )
            .subscribe();

        // Also subscribe to history for new comments/actions
        const historyChannel = supabase
            .channel('public:complaint_history')
            .on('postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'complaint_history', filter: `complaint_id=eq.${id}` },
                () => {
                    fetchComplaint(); // Refresh to show new history items
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
            supabase.removeChannel(historyChannel);
        };
    }, [id]);

    const [updating, setUpdating] = useState(false);

    // Messaging State
    const [newMessage, setNewMessage] = useState('');
    const [isInternal, setIsInternal] = useState(false);
    const [sendingMessage, setSendingMessage] = useState(false);

    const handleSendMessage = async () => {
        if (!newMessage.trim()) return;
        setSendingMessage(true);
        try {
            await api.addComment(id, user.id, newMessage, isInternal);
            setNewMessage('');
            setIsInternal(false);
            await fetchComplaint(); // Refresh timeline
        } catch (error) {
            console.error("Failed to send message", error);
            alert("Failed to send message");
        } finally {
            setSendingMessage(false);
        }
    };

    const submitFeedback = async (data) => {
        try {
            await api.submitSurvey(data);
        } catch (error) {
            console.error(error);
        }
    };

    const handleStatusUpdate = async (newStatus, extraData = {}) => {
        try {
            setUpdating(true);
            const updatePayload = { status: newStatus, ...extraData };
            await api.updateComplaint(id, updatePayload, user.id);
            await fetchComplaint();
        } catch (error) {
            console.error("Failed to update status", error);
        } finally {
            setUpdating(false);
            setShowResolveModal(false);
        }
    };

    const [showResolveModal, setShowResolveModal] = useState(false);
    const [resolveData, setResolveData] = useState({ rootCause: '', actionTaken: '' });

    const handleReopen = async () => {
        if (!confirm('Are you sure you want to reopen this ticket?')) return;
        try {
            setUpdating(true);
            await api.reopenComplaint(id, user.id);
            await fetchComplaint();
        } catch (error) { console.error(error); } finally { setUpdating(false); }
    };

    const handleEscalate = async () => {
        if (!confirm('Escalate this ticket to Critical priority?')) return;
        try {
            setUpdating(true);
            await api.escalateComplaint(id, user.id);
            await fetchComplaint();
        } catch (error) { console.error(error); } finally { setUpdating(false); }
    };

    if (loading) return (
        <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
    );

    if (!complaint) return (
        <div className="text-center py-10">
            <p className="text-gray-500">Ticket not found</p>
            <button onClick={() => navigate('/agent/dashboard')} className="text-indigo-600 font-medium hover:underline mt-2">
                Back to Dashboard
            </button>
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto">
            {/* Breadcrumbs / Back navigation */}
            <div className="flex items-center justify-between mb-6">
                <button
                    onClick={() => navigate('/agent/dashboard')}
                    className="flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
                >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back to Workspace
                </button>
                <div className="text-sm text-gray-400">
                    Ticket ID: <span className="font-mono text-gray-600 select-all">#{complaint.id}</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* LEFT COLUMN - Main Content */}
                <div className="lg:col-span-2 space-y-6">

                    {/* Ticket Header Card */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <StatusBadge status={complaint.status} />
                                <h1 className="text-2xl font-bold text-gray-900 mt-3 leading-tight">{complaint.title}</h1>
                                <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                                    <span className="flex items-center gap-1">
                                        <Clock size={14} /> Created {new Date(complaint.createdAt).toLocaleDateString()}
                                    </span>
                                    <span>•</span>
                                    <span>{complaint.category}</span>
                                </div>
                            </div>
                            <div className={`p-3 rounded-lg ${complaint.priority === 'Critical' ? 'bg-red-50 text-red-600' :
                                complaint.priority === 'High' ? 'bg-orange-50 text-orange-600' : 'bg-gray-50 text-gray-500'
                                }`}>
                                <AlertTriangle size={20} />
                            </div>
                        </div>

                        <div className="prose prose-sm text-gray-600 bg-gray-50 p-5 rounded-xl border border-gray-100 mb-8">
                            {complaint.description}
                        </div>

                        {/* Attachments Section */}
                        {complaint.attachmentUrls && complaint.attachmentUrls.length > 0 && (
                            <div className="mb-8">
                                <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                                    <Paperclip size={16} /> Attachments
                                </h3>
                                <div className="flex flex-wrap gap-4">
                                    {complaint.attachmentUrls.map((url, idx) => (
                                        <a
                                            key={idx}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 px-4 py-3 bg-white border border-gray-200 rounded-xl hover:border-indigo-300 hover:shadow-sm transition-all text-sm text-gray-700 font-medium"
                                        >
                                            <div className="bg-indigo-50 p-1.5 rounded-lg text-indigo-600">
                                                <Paperclip size={14} />
                                            </div>
                                            Attachment {idx + 1}
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Action Toolbar */}
                        <div className="flex flex-wrap gap-3 pt-6 border-t border-gray-100">
                            {/* AGENT ACTIONS */}
                            {(user.role === 'agent' || user.role === 'admin') && (
                                <>
                                    {complaint.status !== 'In Progress' && complaint.status !== 'Resolved' && (
                                        <button
                                            onClick={() => handleStatusUpdate('In Progress')}
                                            disabled={updating}
                                            className="inline-flex items-center px-4 py-2 bg-indigo-600 border border-transparent rounded-lg font-semibold text-xs text-white uppercase tracking-widest hover:bg-indigo-700 transition"
                                        >
                                            Start Working
                                        </button>
                                    )}

                                    {complaint.status !== 'Resolved' && complaint.status !== 'Closed' && (
                                        <button
                                            onClick={() => setShowResolveModal(true)}
                                            disabled={updating}
                                            className="inline-flex items-center px-4 py-2 bg-green-600 border border-transparent rounded-lg font-semibold text-xs text-white uppercase tracking-widest hover:bg-green-700 transition"
                                        >
                                            <CheckCircle size={16} className="mr-2" />
                                            Resolve...
                                        </button>
                                    )}

                                    {!complaint.is_escalated && complaint.status !== 'Resolved' && (
                                        <button
                                            onClick={handleEscalate}
                                            disabled={updating}
                                            className="inline-flex items-center px-4 py-2 bg-red-100 border border-transparent rounded-lg font-semibold text-xs text-red-700 uppercase tracking-widest hover:bg-red-200 transition"
                                        >
                                            <AlertTriangle size={16} className="mr-2" />
                                            Escalate
                                        </button>
                                    )}
                                </>
                            )}

                            {/* CUSTOMER ACTIONS */}
                            {user.role === 'customer' && (complaint.status === 'Resolved' || complaint.status === 'Closed') && (
                                <button
                                    onClick={handleReopen}
                                    disabled={updating}
                                    className="inline-flex items-center px-4 py-2 bg-yellow-100 border border-transparent rounded-lg font-semibold text-xs text-yellow-800 uppercase tracking-widest hover:bg-yellow-200 transition"
                                >
                                    Reopen Ticket
                                </button>
                            )}
                        </div>

                        {/* Resolve Modal */}
                        {showResolveModal && (
                            <div className="fixed inset-0 bg-gray-900/50 flex items-center justify-center z-50 p-4">
                                <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
                                    <h3 className="text-lg font-bold mb-4">Resolve Ticket</h3>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Root Cause</label>
                                            <input
                                                type="text"
                                                className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                                                placeholder="e.g., Network Outage, User Error"
                                                value={resolveData.rootCause}
                                                onChange={e => setResolveData(prev => ({ ...prev, rootCause: e.target.value }))}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Action Taken</label>
                                            <textarea
                                                className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                                                rows={3}
                                                placeholder="Describe how the issue was fixed..."
                                                value={resolveData.actionTaken}
                                                onChange={e => setResolveData(prev => ({ ...prev, actionTaken: e.target.value }))}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Resolution Attachment (Optional)</label>
                                            <input
                                                type="file"
                                                className="w-full text-xs"
                                                onChange={async (e) => {
                                                    const file = e.target.files[0];
                                                    if (file) {
                                                        const path = await api.uploadFile(file);
                                                        setResolveData(prev => ({ ...prev, attachment: path }));
                                                    }
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex justify-end gap-3 mt-6">
                                        <button
                                            onClick={() => setShowResolveModal(false)}
                                            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={() => handleStatusUpdate('Resolved', {
                                                root_cause: resolveData.rootCause,
                                                action_taken: resolveData.actionTaken,
                                                attachment: resolveData.attachment
                                            })}
                                            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium"
                                        >
                                            Confirm Resolution
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Activity Log */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8">
                        <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <MessageSquare size={20} className="text-gray-400" />
                            Activity Timeline
                        </h3>

                        <div className="relative">
                            <div className="absolute top-0 bottom-0 left-4 w-px bg-gray-200"></div>
                            <div className="space-y-8 relative">
                                {/* Input Note Placeholder */}
                                <div className="flex gap-4 items-start">
                                    <div className="relative z-10 h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center border-2 border-white shadow-sm flex-shrink-0">
                                        <User size={14} className="text-gray-500" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="relative shadow-sm rounded-lg">
                                            <input
                                                type="text"
                                                className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pr-32 sm:text-sm border-gray-300 rounded-lg py-3 px-4 bg-gray-50 hover:bg-white transition-colors border"
                                                placeholder={isInternal ? "Add a private internal note..." : "Add a reply to customer..."}
                                                value={newMessage}
                                                onChange={(e) => setNewMessage(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                        e.preventDefault();
                                                        handleSendMessage();
                                                    }
                                                }}
                                            />
                                            <div className="absolute inset-y-0 right-0 flex items-center pr-1.5 gap-2">
                                                {(user.role === 'agent' || user.role === 'admin') && (
                                                    <button
                                                        onClick={() => setIsInternal(!isInternal)}
                                                        className={`text-[10px] font-bold px-2 py-1 rounded transition-colors ${isInternal ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-gray-100 text-gray-500 border border-gray-200'}`}
                                                        title="Toggle Internal Note"
                                                    >
                                                        {isInternal ? 'INTERNAL' : 'PUBLIC'}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={handleSendMessage}
                                                    disabled={!newMessage.trim() || sendingMessage}
                                                    className="inline-flex items-center border border-transparent rounded shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none p-1.5 m-1 disabled:opacity-50"
                                                >
                                                    <Send size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {complaint.history.slice().reverse()
                                    .filter(event => (user.role === 'agent' || user.role === 'admin') || !event.is_internal)
                                    .map((event) => (
                                        <div key={event.id} className={`flex gap-4 items-start group ${event.is_internal ? 'opacity-75' : ''}`}>
                                            <div className={`relative z-10 h-8 w-8 rounded-full flex items-center justify-center border-2 border-white shadow-sm flex-shrink-0 ${event.action === 'Resolved' ? 'bg-green-100 text-green-600' :
                                                event.action === 'Status Change' ? 'bg-blue-100 text-blue-600' :
                                                    event.action === 'Internal Note' ? 'bg-amber-100 text-amber-600' :
                                                        'bg-gray-100 text-gray-500'
                                                }`}>
                                                {event.action === 'Resolved' ? <CheckCircle size={14} /> :
                                                    event.action === 'Internal Note' ? <Shield size={14} /> :
                                                        event.action === 'Assigned' ? <User size={14} /> :
                                                            <Clock size={14} />}
                                            </div>
                                            <div className={`flex-1 rounded-lg p-4 group-hover:bg-gray-100 transition-colors ${event.is_internal ? 'bg-amber-50/50 border border-amber-100' : 'bg-gray-50'}`}>
                                                <div className="flex justify-between items-start mb-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-gray-900 text-sm">{event.action}</span>
                                                        {event.is_internal && <span className="text-[10px] bg-amber-200 text-amber-800 px-1.5 rounded font-bold uppercase">Internal</span>}
                                                    </div>
                                                    <span className="text-xs text-gray-500">{new Date(event.timestamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                                                </div>
                                                <p className="text-sm text-gray-600">{event.details || 'No details provided.'}</p>
                                                <p className="text-xs text-gray-400 mt-2">Performed by {event.performer || 'System'}</p>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN - Sidebar Info */}
                <div className="space-y-6">
                    {/* SLA Timer */}
                    {complaint.status !== 'Resolved' && complaint.status !== 'Closed' && complaint.sla_deadline && (
                        <SLATimer deadline={complaint.sla_deadline} status={complaint.status} />
                    )}

                    {/* Feedback Form for Customer */}
                    {complaint.status === 'Resolved' && user.role === 'customer' && (
                        <FeedbackForm complaintId={complaint.id} onSubmit={submitFeedback} />
                    )}

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Customer Details</h3>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
                                {complaint.userId?.substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                                <p className="text-sm font-bold text-gray-900">User {complaint.userId}</p>
                                <p className="text-xs text-gray-500">Customer</p>
                            </div>
                        </div>
                        <div className="border-t border-gray-100 pt-4 space-y-3">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Email</span>
                                <span className="text-gray-900 font-medium">user{complaint.userId}@example.com</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Phone</span>
                                <span className="text-gray-900 font-medium">+1 (555) 000-0000</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Estimated Resolution</h3>
                        {complaint.estimated_resolution ? (
                            <div className="flex items-center gap-3 mb-4">
                                <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                                    <Clock size={20} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-900">
                                        {new Date(complaint.estimated_resolution).toLocaleDateString()}
                                    </p>
                                    <p className="text-xs text-gray-500">Target Date</p>
                                </div>
                            </div>
                        ) : (
                            <div className="text-sm text-gray-500 mb-4 bg-gray-50 p-3 rounded-lg border border-dashed border-gray-200">
                                No estimate provided yet.
                            </div>
                        )}

                        {(user.role === 'agent' || user.role === 'admin') && (
                            <div className="pt-4 border-t border-gray-100">
                                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-2">Set/Update Estimate</label>
                                <input
                                    type="date"
                                    className="w-full text-xs border-gray-200 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                                    onChange={(e) => handleStatusUpdate(complaint.status, { estimatedResolution: e.target.value })}
                                />
                            </div>
                        )}
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">SLA Status</h3>
                        <div className="flex items-center gap-2 mb-2">
                            <div className="h-2 flex-1 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-green-500 w-3/4"></div>
                            </div>
                            <span className="text-xs font-bold text-gray-700">75%</span>
                        </div>
                        <p className="text-xs text-gray-500">Response time within expected limits.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TicketDetails;
