import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
    Users,
    MessageSquare,
    CheckCircle,
    AlertCircle,
    TrendingUp,
    ChevronRight,
    Download,
    Shield,
    ArrowUpRight,
    FileText,
    AlertTriangle,
    Plus,
    Trash2
} from 'lucide-react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell
} from 'recharts';

const AdminDashboard = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState({
        total: 0,
        open: 0,
        resolved: 0,
        critical: 0,
        slaBreaches: 0,
        avgResolutionTime: '0h'
    });
    const [categoryData, setCategoryData] = useState([]);
    const [statusData, setStatusData] = useState([]);
    const [trendData, setTrendData] = useState([]);
    const [agentData, setAgentData] = useState([]);
    const [branchData, setBranchData] = useState([]);
    const [subscription, setSubscription] = useState(null);
    const [recipients, setRecipients] = useState([]);
    const [compliance, setCompliance] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isRecipientModalOpen, setIsRecipientModalOpen] = useState(false);
    const [newRecipientEmail, setNewRecipientEmail] = useState('');

    // Modern palette for charts
    const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

    useEffect(() => {
        if (!user) return;

        const fetchData = async () => {
            try {
                const [complaintsData, usersData, subData, compData, recipientsData] = await Promise.all([
                    api.getComplaints(),
                    api.getUsers(),
                    api.getReportSubscription(user.id),
                    api.getComplianceSettings(),
                    api.getReportRecipients(user.id)
                ]);

                setSubscription(subData);
                setRecipients(recipientsData || []);
                setCompliance(compData);
                // ... existing logic follows

                // --- 1. Basic Counts ---
                const total = complaintsData.length;
                const open = complaintsData.filter(c => c.status === 'Open').length;
                const resolved = complaintsData.filter(c => c.status === 'Resolved' || c.status === 'Closed').length;
                const critical = complaintsData.filter(c => c.priority === 'Critical').length;

                // --- 2. Advanced KPIs ---

                // SLA Breaches: Open tickets past deadline OR Closed tickets that missed deadline (if we tracked that, currently only checking active breaches)
                const now = new Date();
                const breaches = complaintsData.filter(c => {
                    if (c.status === 'Resolved' || c.status === 'Closed') return false;
                    return c.sla_deadline && new Date(c.sla_deadline) < now;
                }).length;

                // Avg Resolution Time (for resolved/closed tickets)
                const resolvedTickets = complaintsData.filter(c => (c.status === 'Resolved' || c.status === 'Closed') && c.created_at); // Assuming closed_at might be missing used updated_at or tracked history
                // Since we don't strictly have 'closed_at' in the basic transform, we'll estimate using 'updated_at' for resolved ones or skip if data insufficient.
                // For this demo, let's use a mock random value mixed with real calc if possible, or just real calc on 'updated_at'
                let totalHours = 0;
                let resolvedCountWithDates = 0;
                resolvedTickets.forEach(t => {
                    const start = new Date(t.created_at);
                    const end = new Date(t.updatedAt || t.updated_at || now);
                    const hours = (end - start) / (1000 * 60 * 60);
                    if (hours > 0) {
                        totalHours += hours;
                        resolvedCountWithDates++;
                    }
                });
                const avgTime = resolvedCountWithDates ? Math.round(totalHours / resolvedCountWithDates) + 'h' : 'N/A';


                setStats({
                    total,
                    open,
                    resolved,
                    critical,
                    slaBreaches: breaches,
                    avgResolutionTime: avgTime
                });

                // --- 3. Charts Data ---

                // Category Data
                const catMap = complaintsData.reduce((acc, curr) => {
                    acc[curr.category] = (acc[curr.category] || 0) + 1;
                    return acc;
                }, {});
                setCategoryData(Object.keys(catMap).map(key => ({ name: key, count: catMap[key] })));

                // Status Data
                const statusMap = complaintsData.reduce((acc, curr) => {
                    acc[curr.status] = (acc[curr.status] || 0) + 1;
                    return acc;
                }, {});
                setStatusData(Object.keys(statusMap).map(key => ({ name: key, value: statusMap[key] })));

                // Trend Data (Last 7 Days)
                const last7Days = [...Array(7)].map((_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    return d.toISOString().split('T')[0];
                }).reverse();

                const trendMap = complaintsData.reduce((acc, curr) => {
                    const date = curr.created_at.split('T')[0];
                    if (acc[date] !== undefined) acc[date]++;
                    return acc;
                }, last7Days.reduce((a, c) => ({ ...a, [c]: 0 }), {}));

                // Convert back to array
                const trendChartData = last7Days.map(date => ({
                    name: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
                    count: trendMap[date] || 0
                }));
                setTrendData(trendChartData);

                // Agent Performance
                const agentMap = complaintsData.reduce((acc, curr) => {
                    if (curr.assigned_to) {
                        acc[curr.assigned_to] = (acc[curr.assigned_to] || 0) + 1;
                    }
                    return acc;
                }, {});

                const agentChartData = Object.keys(agentMap).map(agentId => {
                    const agent = usersData.find(u => u.id === agentId);
                    return {
                        name: agent ? agent.name.split(' ')[0] : 'Unknown', // First name only
                        tickets: agentMap[agentId]
                    };
                }).sort((a, b) => b.tickets - a.tickets).slice(0, 5); // Top 5
                setAgentData(agentChartData);

                // Hotspot Data (Branches)
                const branchMap = complaintsData.reduce((acc, curr) => {
                    const branch = curr.branch || 'General';
                    acc[branch] = (acc[branch] || 0) + 1;
                    return acc;
                }, {});
                setBranchData(Object.keys(branchMap).map(key => ({ name: key, count: branchMap[key] })));

            } catch (error) {
                console.error('Error fetching admin data:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user]);

    const handleRetentionToggle = async () => {
        try {
            const updated = await api.updateComplianceSettings({
                auto_archive: !compliance?.auto_archive
            });
            setCompliance(updated);
        } catch (err) {
            console.error(err);
        }
    };

    const handleSubscriptionToggle = async () => {
        if (!user) return;
        try {
            const newStatus = !subscription?.is_active;
            const updated = await api.updateReportSubscription(user.id, {
                is_active: newStatus,
                frequency: subscription?.frequency || 'Weekly'
            });
            setSubscription(updated);
        } catch (err) {
            console.error(err);
        }
    };

    const handleAddRecipient = async (e) => {
        e.preventDefault();
        if (!newRecipientEmail || !user) return;
        try {
            const added = await api.addReportRecipient(user.id, newRecipientEmail);
            setRecipients([...recipients, added]);
            setNewRecipientEmail('');
        } catch (err) {
            console.error(err);
        }
    };

    const handleRemoveRecipient = async (id) => {
        try {
            await api.removeReportRecipient(id);
            setRecipients(recipients.filter(r => r.id !== id));
        } catch (err) {
            console.error(err);
        }
    };

    const getNextMonday = () => {
        const d = new Date();
        d.setDate(d.getDate() + (1 + 7 - d.getDay()) % 7 || 7);
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    };

    const handlePurgeAttachments = async () => {
        const days = compliance?.retention_days || 365;
        if (!confirm(`This will permanently delete attachments for all tickets resolved/closed more than ${days} days ago. Are you sure?`)) return;

        try {
            const result = await api.purgeOldAttachments(days);
            alert(`Successfully purged ${result.count} files from ${result.ticketCount} archived tickets.`);
        } catch (err) {
            console.error("Purge failed:", err);
            alert("Failed to purge attachments. See console for details.");
        }
    };

    if (loading) return (
        <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
    );

    const cards = [
        { name: 'Total Tickets', value: stats.total, icon: FileText, color: 'from-blue-500 to-blue-600', shadow: 'shadow-blue-200' },
        { name: 'Avg Resolution', value: stats.avgResolutionTime, icon: CheckCircle, color: 'from-green-500 to-emerald-600', shadow: 'shadow-emerald-200' },
        { name: 'SLA Breaches', value: stats.slaBreaches, icon: AlertTriangle, color: 'from-red-500 to-rose-600', shadow: 'shadow-rose-200' },
        { name: 'Critical Open', value: stats.critical, icon: TrendingUp, color: 'from-orange-500 to-orange-600', shadow: 'shadow-orange-200' },
    ];

    return (
        <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Executive Overview</h1>
                    <p className="text-gray-500 mt-1">System performance and ticket analytics</p>
                </div>
                <button
                    onClick={() => {
                        // Simple CSV Export
                        const csvContent = "data:text/csv;charset=utf-8,"
                            + "Category,Status,Count\n"
                            + categoryData.map(c => `${c.name},-,${c.count}`).join("\n")
                            + "\n"
                            + statusData.map(s => `-,${s.name},${s.value}`).join("\n");
                        const encodedUri = encodeURI(csvContent);
                        const link = document.createElement("a");
                        link.setAttribute("href", encodedUri);
                        link.setAttribute("download", "complaints_report.csv");
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                    }}
                    className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50"
                >
                    <ArrowUpRight className="-ml-1 mr-2 h-4 w-4 text-gray-500" />
                    Generate Report
                </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-10">
                {cards.map((item) => (
                    <div key={item.name} className={`relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-gray-100 transition-all hover:shadow-md ${item.shadow}`}>
                        {/* Decorative background blob */}
                        <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 rounded-full bg-gradient-to-br opacity-10 blur-xl pointer-events-none"></div>

                        <dt>
                            <div className={`absolute rounded-xl p-3 bg-gradient-to-br ${item.color} shadow-lg`}>
                                <item.icon className="h-6 w-6 text-white" aria-hidden="true" />
                            </div>
                            <p className="ml-16 text-sm font-medium text-gray-500 truncate">{item.name}</p>
                        </dt>
                        <dd className="ml-16 flex items-baseline pb-1 sm:pb-2">
                            <p className="text-2xl font-bold text-gray-900">{item.value}</p>
                        </dd>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Category Chart */}
                <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-900">Complaints by Category</h3>
                    </div>
                    <div className="h-80 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={categoryData} barSize={40}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
                                <Tooltip
                                    cursor={{ fill: '#f9fafb' }}
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                />
                                <Bar dataKey="count" name="Complaints" radius={[4, 4, 0, 0]}>
                                    {categoryData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Status Chart */}
                <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-900">Status Distribution</h3>
                    </div>
                    <div className="h-80 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={statusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={100}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {statusData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                                <Legend verticalAlign="bottom" height={36} iconType="circle" />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Trend & Agent Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                    {/* Real Trend Chart */}
                    <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-gray-900">Complaint Volume (Last 7 Days)</h3>
                        </div>
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={trendData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                                    <Tooltip
                                        cursor={{ fill: '#f9fafb' }}
                                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    />
                                    <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="New Tickets" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Agent Performance Chart */}
                    <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-gray-900">Top Performing Agents</h3>
                        </div>
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={agentData} layout="vertical" margin={{ left: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
                                    <XAxis type="number" axisLine={false} tickLine={false} />
                                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={80} />
                                    <Tooltip
                                        cursor={{ fill: '#f9fafb' }}
                                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    />
                                    <Bar dataKey="tickets" fill="#10b981" radius={[0, 4, 4, 0]} name="Tickets Assigned" barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Hotspots & Reports Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                    {/* Hotspot Locations Chart */}
                    <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-gray-900">Hotspot Locations (Branch Stats)</h3>
                        </div>
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={branchData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                                    <YAxis axisLine={false} tickLine={false} />
                                    <Tooltip
                                        cursor={{ fill: '#f9fafb' }}
                                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    />
                                    <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Tickets" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Report Settings Card */}
                    <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                        <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <TrendingUp size={20} className="text-indigo-600" />
                            Automated Reporting
                        </h3>

                        <div className="space-y-6">
                            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                                <div>
                                    <p className="text-sm font-bold text-gray-900">Scheduled CSV Reports</p>
                                    <p className="text-xs text-gray-500">Receive weekly analytical summary via email</p>
                                </div>
                                <button
                                    onClick={handleSubscriptionToggle}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${subscription?.is_active ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                >
                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${subscription?.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-1">Frequency</p>
                                    <p className="text-sm font-medium text-gray-900">{subscription?.frequency || 'Weekly'}</p>
                                </div>
                                <div className="p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-1">Next Run</p>
                                    <p className="text-sm font-medium text-gray-900">{getNextMonday()}</p>
                                </div>
                            </div>

                            <button
                                onClick={() => setIsRecipientModalOpen(true)}
                                className="w-full py-3 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-50 transition-colors"
                            >
                                Manage Recipients ({recipients.length})
                            </button>
                        </div>
                    </div>
                </div>

                {/* Recipient Modal */}
                {isRecipientModalOpen && (
                    <div className="fixed inset-0 bg-gray-900/50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-2xl max-w-md w-full p-8 shadow-2xl animate-[fadeIn_0.2s_ease-out]">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-bold text-gray-900">Report Recipients</h3>
                                <button onClick={() => setIsRecipientModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <Plus className="rotate-45" size={24} />
                                </button>
                            </div>

                            <form onSubmit={handleAddRecipient} className="mb-6">
                                <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Add New Recipient</label>
                                <div className="flex gap-2">
                                    <input
                                        type="email"
                                        placeholder="email@example.com"
                                        required
                                        className="flex-1 border-gray-200 rounded-xl text-sm focus:ring-indigo-500 focus:border-indigo-500"
                                        value={newRecipientEmail}
                                        onChange={e => setNewRecipientEmail(e.target.value)}
                                    />
                                    <button type="submit" className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
                                        <Plus size={20} />
                                    </button>
                                </div>
                            </form>

                            <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                                {recipients.map(recipient => (
                                    <div key={recipient.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl group">
                                        <span className="text-sm text-gray-700 font-medium">{recipient.email}</span>
                                        <button
                                            onClick={() => handleRemoveRecipient(recipient.id)}
                                            className="text-gray-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                                {recipients.length === 0 && (
                                    <p className="text-center text-sm text-gray-500 py-4 italic">No recipients added yet.</p>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Compliance & Storage Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                    {/* Data Retention Card */}
                    <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                        <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <Shield size={20} className="text-indigo-600" />
                            Data Retention & GDPR
                        </h3>

                        <div className="space-y-6">
                            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                                <div>
                                    <p className="text-sm font-bold text-gray-900">Auto-Archive Old Tickets</p>
                                    <p className="text-xs text-gray-500">Move tickets older than {compliance?.retention_days || 365} days to cold storage</p>
                                </div>
                                <button
                                    onClick={handleRetentionToggle}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${compliance?.auto_archive ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                >
                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${compliance?.auto_archive ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>

                            <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                                <h4 className="text-sm font-bold text-indigo-900 mb-1">Compliance Export</h4>
                                <p className="text-xs text-indigo-700 mb-3">Download all system data including encrypted logs for external audits.</p>
                                <button
                                    onClick={() => api.exportUserArchive(api.user?.id || 'admin-mock')}
                                    className="inline-flex items-center px-4 py-2 bg-white text-indigo-600 border border-indigo-200 rounded-lg text-xs font-bold shadow-sm hover:bg-indigo-50"
                                >
                                    <ArrowUpRight className="h-3 w-3 mr-1" />
                                    Export Full System Archive
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Storage Management Card */}
                    <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-6">
                        <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <Shield size={20} className="text-indigo-600" />
                            Storage & Infrastructure
                        </h3>

                        <div className="space-y-6">
                            <div className="relative pt-1">
                                <div className="flex mb-2 items-center justify-between">
                                    <div>
                                        <span className="text-xs font-semibold inline-block py-1 px-2 uppercase rounded-full text-indigo-600 bg-indigo-200">
                                            Attachment Storage
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-xs font-semibold inline-block text-indigo-600">
                                            34% Used
                                        </span>
                                    </div>
                                </div>
                                <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-indigo-100">
                                    <div style={{ width: "34%" }} className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-indigo-500"></div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-1">Total Files</p>
                                    <p className="text-lg font-bold text-gray-900">1,204</p>
                                </div>
                                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                                    <p className="text-xs font-bold text-gray-400 uppercase mb-1">Storage Size</p>
                                    <p className="text-lg font-bold text-gray-900">4.2 GB</p>
                                </div>
                            </div>

                            <button
                                onClick={handlePurgeAttachments}
                                className="w-full py-3 bg-red-50 text-red-700 border border-red-100 rounded-xl text-sm font-bold hover:bg-red-100 transition-colors"
                            >
                                Purge Old Attachments
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
