import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { FileText, Clock, User, Shield } from 'lucide-react';
import { supabase } from '../../services/supabaseClient';

const AuditLogs = () => {
    const [logs, setLogs] = useState([]);
    const [systemLogs, setSystemLogs] = useState([]);
    const [view, setView] = useState('ticket'); // 'ticket' or 'system'
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLogs = async () => {
            setLoading(true);
            try {
                if (view === 'ticket') {
                    const { data, error } = await supabase
                        .from('complaint_history')
                        .select('*')
                        .order('timestamp', { ascending: false })
                        .limit(50);
                    if (error) throw error;
                    setLogs(data);
                } else {
                    const data = await api.getSystemAuditLogs();
                    setSystemLogs(data);
                }
            } catch (error) {
                console.error("Failed to fetch logs", error);
            } finally {
                setLoading(false);
            }
        };
        fetchLogs();
    }, [view]);

    if (loading) return (
        <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Audit & Security Logs</h1>
                    <p className="text-gray-500 mt-1">Track system activities and security compliance</p>
                </div>

                <div className="flex bg-gray-100 p-1 rounded-xl w-fit">
                    <button
                        onClick={() => setView('ticket')}
                        className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'ticket' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Ticket Activity
                    </button>
                    <button
                        onClick={() => setView('system')}
                        className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'system' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Security Events
                    </button>
                </div>
            </div>

            <div className="bg-white shadow-sm border border-gray-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    {view === 'ticket' ? (
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Timestamp</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Action</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">User</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Details</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Reference</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 flex items-center gap-2">
                                            <Clock size={14} className="text-gray-400" />
                                            {new Date(log.timestamp).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider
                                                ${log.action === 'Resolved' ? 'bg-green-100 text-green-700' :
                                                    log.action === 'Escalated' ? 'bg-red-100 text-red-700' :
                                                        'bg-blue-100 text-blue-700'}`}>
                                                {log.action}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500 font-medium">
                                            {log.performer ? log.performer.substring(0, 8) : 'System'}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-600">{log.details}</td>
                                        <td className="px-6 py-4 text-sm font-mono text-indigo-600">#{log.complaint_id?.substring(0, 8)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Timestamp</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Event</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">User ID</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase">Details</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {systemLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 flex items-center gap-2">
                                            <Shield size={14} className="text-indigo-400" />
                                            {new Date(log.created_at).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider
                                                ${log.event_type === 'LOGIN' ? 'bg-emerald-100 text-emerald-700' :
                                                    log.event_type === 'SIGNUP' ? 'bg-purple-100 text-purple-700' :
                                                        'bg-gray-100 text-gray-700'}`}>
                                                {log.event_type}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500 font-mono">
                                            {log.user_id.substring(0, 8)}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-600">{log.details}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AuditLogs;
