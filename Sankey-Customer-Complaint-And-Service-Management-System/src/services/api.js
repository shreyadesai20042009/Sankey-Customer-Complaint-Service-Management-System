import { supabase } from './supabaseClient';

// Helper to transform Snake Case DB fields to Camel Case App fields
const transformUser = (data) => {
    if (!data) return null;
    return {
        ...data,
        createdAt: data.created_at,
        phone: data.phone || '',
        preferences: data.preferences || {
            notifications: { email: true, sms: false, push: true },
            privacy: { visible_to_agents: false }
        }
    };
};

const transformComplaint = (data) => {
    if (!data) return null;
    return {
        ...data,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        userId: data.user_id,
        assignedTo: data.assigned_to,
        // Ensure history is at least an empty array if missing
        history: data.history || []
    };
};

// SLA Calculation Helper
const calculateSLA = (priority) => {
    const now = new Date();
    // Simple rules: Critical=4h, High=24h, Medium=48h, Low=72h
    const hours = {
        'Critical': 4,
        'High': 24,
        'Medium': 48,
        'Low': 72
    }[priority] || 72;

    return new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();
};

// Safe UUID Generator for all environments
const generateUUID = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

export const api = {
    login: async (identifier, password) => {
        // Support both Email and Phone login
        const isEmail = identifier.includes('@');
        const loginPayload = isEmail
            ? { email: identifier.trim(), password }
            : { phone: identifier.trim(), password };

        const { data, error } = await supabase.auth.signInWithPassword(loginPayload);

        if (error) {
            console.warn('Supabase Auth failed, checking public.users for demo fallback...', error.message);

            // DEMO FALLBACK: Check public.users table directly for seeded users
            const { data: profile, error: profileError } = await supabase
                .from('users')
                .select('*')
                .eq(isEmail ? 'email' : 'phone', identifier.trim())
                .eq('password', password) // Matching the plain-text password column from SQL seed
                .single();

            if (profile) {
                console.log('Demo user authenticated via public.users table');
                return { user: transformUser(profile), session: null };
            }

            throw error; // If both fail, throw original auth error
        }

        // Fetch user profile from public table for real auth users
        const { data: profile, error: profileError } = await supabase
            .from('users')
            .select('*')
            .eq('id', data.user.id)
            .single();

        if (profileError) {
            console.error('Profile not found in public.users table for auth user:', data.user.id);
            throw profileError;
        }

        // Log System Event
        await api.logSystemEvent(data.user.id, 'LOGIN', 'User logged into the system');

        return { user: transformUser(profile), session: data.session };
    },

    signup: async (userData) => {
        const { data, error } = await supabase.auth.signUp({
            email: userData.email.trim(),
            password: userData.password,
            options: {
                data: {
                    name: userData.name,
                    role: userData.role || 'customer',
                    phone: userData.phone || '',
                    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(userData.name)}&background=random`
                }
            }
        });

        if (error) throw error;

        // Note: The handle_new_user trigger in the DB will automatically 
        // create the profile in public.users when auth.signUp succeeds.
        // However, we may want to ensure the password column is synced for our demo fallback
        try {
            await supabase
                .from('users')
                .update({ password: userData.password })
                .eq('id', data.user.id);
        } catch (e) {
            console.warn('Could not sync password to public.users table:', e);
        }

        return { user: data.user, session: data.session };
    },

    updateProfile: async (userId, updates) => {
        const { data, error } = await supabase
            .from('users')
            .update(updates)
            .eq('id', userId)
            .select()
            .single();

        if (error) throw error;
        return transformUser(data);
    },

    getUsers: async () => {
        const { data, error } = await supabase
            .from('users')
            .select('*');

        if (error) throw error;
        return data.map(transformUser);
    },

    getComplaints: async (filters = {}) => {
        let query = supabase
            .from('complaints')
            .select('*');

        if (filters.userId) {
            query = query.eq('user_id', filters.userId);
        }
        if (filters.assignedTo) {
            query = query.eq('assigned_to', filters.assignedTo);
        }
        if (filters.status) {
            query = query.eq('status', filters.status);
        }

        const { data, error } = await query;
        if (error) throw error;

        // List view usually ignores history, but let's initialize it as empty
        return data.map(transformComplaint);
    },

    createComplaint: async (complaintData) => {
        // Generate ID client-side to satisfy non-null constraint
        const complaintId = generateUUID();

        // AUTO-ASSIGNMENT LOGIC (Rule-based)
        const { data: agents } = await supabase.from('users').select('id, name').eq('role', 'agent');

        let assignedAgent = null;
        if (agents && agents.length > 0) {
            // Simulated specialization rules
            const techCategories = ['Technical', 'Bug Reports', 'Hardware'];
            const billingCategories = ['Billing', 'Payments', 'Refunds'];

            if (techCategories.includes(complaintData.category)) {
                assignedAgent = agents[0].id;
            } else if (billingCategories.includes(complaintData.category)) {
                assignedAgent = agents[1]?.id || agents[0].id;
            } else {
                const randomIndex = Math.floor(Math.random() * agents.length);
                assignedAgent = agents[randomIndex].id;
            }
        }

        const insertData = {
            id: complaintId,
            title: complaintData.title,
            description: complaintData.description,
            category: complaintData.category,
            branch: complaintData.branch || 'General',
            priority: complaintData.priority,
            user_id: complaintData.userId,
            status: 'Open',
            assigned_to: assignedAgent, // Set the auto-assigned agent
            attachments: complaintData.attachments || [], // Array of file paths
            sla_deadline: calculateSLA(complaintData.priority)
        };

        const { data, error } = await supabase
            .from('complaints')
            .insert([insertData])
            .select()
            .single();

        if (error) throw error;

        // Create initial history record
        const historyData = {
            id: generateUUID(),
            complaint_id: complaintId,
            action: 'Created',
            performer: complaintData.userId,
            timestamp: new Date().toISOString()
        };

        const { data: historyEntry, error: historyError } = await supabase
            .from('complaint_history')
            .insert([historyData])
            .select()
            .single();

        if (historyError) {
            console.error("Failed to create history", historyError);
            // Verify if we should throw or just log. For now, log.
        }

        // Notify User via Mock Email (and now Database Notifications)
        // 1. Notify the User who created it
        await supabase.from('notifications').insert([{
            user_id: complaintData.userId,
            message: `Ticket #${complaintId.substring(0, 8)} created successfully.`,
        }]);

        // 2. Notify the Assigned Agent (if any)
        if (assignedAgent) {
            await supabase.from('notifications').insert([{
                user_id: assignedAgent,
                message: `New Ticket Assigned: #${complaintId.substring(0, 8)} - ${complaintData.title}`,
            }]);
        }

        const result = transformComplaint(data);
        // Attach history manually
        result.history = historyEntry ? [historyEntry] : [];
        return result;
    },

    getComplaintById: async (id) => {
        const { data, error } = await supabase
            .from('complaints')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;

        // Fetch history
        const { data: historyData, error: historyError } = await supabase
            .from('complaint_history')
            .select('*')
            .eq('complaint_id', id)
            .order('timestamp', { ascending: true });

        const complaint = transformComplaint(data);
        complaint.history = historyData || [];

        // Generate Signed URLs for attachments
        if (complaint.attachments && complaint.attachments.length > 0) {
            const signedUrls = await Promise.all(complaint.attachments.map(async (path) => {
                const { data } = await supabase.storage.from('attachments').createSignedUrl(path, 3600); // 1 hour link
                return data?.signedUrl || null;
            }));
            complaint.attachmentUrls = signedUrls.filter(Boolean);
        }

        return complaint;
    },

    updateComplaint: async (id, updates, userId) => {
        // Map updates to snake_case
        const dbUpdates = {};
        if (updates.status) dbUpdates.status = updates.status;
        if (updates.assignedTo) dbUpdates.assigned_to = updates.assignedTo;
        if (updates.priority) dbUpdates.priority = updates.priority;
        if (updates.estimatedResolution) dbUpdates.estimated_resolution = updates.estimatedResolution;

        dbUpdates.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('complaints')
            .update(dbUpdates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        // Create history entry
        if (updates.status) {
            await supabase.from('complaint_history').insert([{
                complaint_id: id,
                action: 'Status Change',
                details: `Changed to ${updates.status}`,
                performer: userId,
            }]);
        }
        if (updates.assignedTo) {
            await supabase.from('complaint_history').insert([{
                complaint_id: id,
                action: 'Assigned',
                details: `Assigned to user ${updates.assignedTo}`,
                performer: userId,
            }]);
        }

        // Handle Resolution with Root Cause
        if (updates.root_cause) {
            // Update the complaint record itself with root cause data if columns exist
            // Note: We primarily store this in history for now or assume columns added
            await supabase.from('complaints').update({
                root_cause: updates.root_cause,
                action_taken: updates.action_taken,
                closed_at: new Date().toISOString()
            }).eq('id', id);
        }

        // --- NOTIFICATIONS ---
        // Fetch complaint to get owner ID if not passed (though we usually know it)
        // For simplicity, we might just notify the assigned_to or the owner depending on who did the action.
        // We'll assume the caller of `updateComplaint` might be agent or user.

        // Notify the OWNER if an AGENT updated it
        // (Simplified logic: always notify the ticket owner unless they are the performer, which we don't easily check here without extra query. 
        // We'll just notify the ticket owner for status changes.)
        if (updates.status) {
            // We need to fetch the ticket to know who owns it, if we didn't pass ownerId.
            // But we return `data` which is the updated record!
            const ticketOwner = data.user_id;
            const ticketAgent = data.assigned_to;

            // Notify Customer
            if (userId !== ticketOwner) { // If performer is not the owner
                await supabase.from('notifications').insert([{
                    user_id: ticketOwner,
                    message: `Ticket #${id.substring(0, 8)} status updated to: ${updates.status}`,
                }]);
            }

            // Notify Agent
            if (userId !== ticketAgent && ticketAgent) {
                await supabase.from('notifications').insert([{
                    user_id: ticketAgent,
                    message: `Ticket #${id.substring(0, 8)} status updated to: ${updates.status}`,
                }]);
            }
        }

        return transformComplaint(data);
    },

    reopenComplaint: async (id, userId) => {
        // 1. Fetch current complaint to check dates
        const { data: current, error: fetchError } = await supabase
            .from('complaints')
            .select('updated_at, status')
            .eq('id', id)
            .single();

        if (fetchError) throw fetchError;

        // 2. Check 30-day window
        const lastUpdate = new Date(current.updated_at);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        if (lastUpdate < thirtyDaysAgo) {
            throw new Error("Cannot reopen ticket. The 30-day window has expired. Please create a new complaint.");
        }

        const { data, error } = await supabase
            .from('complaints')
            .update({
                status: 'Open',
                is_reopened: true,
                updated_at: new Date().toISOString()
            })
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        await supabase.from('complaint_history').insert([({
            complaint_id: id,
            action: 'Reopened',
            details: 'Customer reopened the ticket',
            performer: userId,
        })]);

        return transformComplaint(data);
    },

    escalateComplaint: async (id, userId) => {
        const { data, error } = await supabase
            .from('complaints')
            .update({
                priority: 'Critical',
                is_escalated: true,
                updated_at: new Date().toISOString()
            })
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        await supabase.from('complaint_history').insert([{
            complaint_id: id,
            action: 'Escalated',
            details: 'Ticket escalated to Critical',
            performer: userId,
        }]);

        // Notify Admins (Mock: Notify specific admin or just log)
        // For now, let's notify the assigned agent if any
        if (data.assigned_to) {
            await supabase.from('notifications').insert([{
                user_id: data.assigned_to,
                message: `URGENT: Ticket #${id.substring(0, 8)} was SCALATED!`,
            }]);
        }

        return transformComplaint(data);
    },

    // --- NEW FEATURES ---

    uploadFile: async (file) => {
        // 1. Validate Size (10MB)
        if (file.size > 10 * 1024 * 1024) {
            throw new Error('File size exceeds 10MB limit');
        }

        // 2. Generate Unique Path
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        // 3. Upload to 'attachments' bucket
        const { error } = await supabase.storage
            .from('attachments')
            .upload(filePath, file);

        if (error) throw error;
        return filePath; // Return path to store in DB
    },

    getNotifications: async (userId) => {
        const { data, error } = await supabase
            .from('notifications')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data;
    },

    markNotificationRead: async (id) => {
        const { error } = await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('id', id);
        if (error) throw error;
    },

    submitSurvey: async (surveyData) => {
        const { error } = await supabase
            .from('surveys')
            .insert([{
                complaint_id: surveyData.complaintId,
                rating: surveyData.rating,
                comment: surveyData.comment
            }]);
        if (error) throw error;
    },

    addComment: async (complaintId, userId, message, isInternal = false) => {
        const { data, error } = await supabase
            .from('complaint_history')
            .insert([{
                id: generateUUID(),
                complaint_id: complaintId,
                action: isInternal ? 'Internal Note' : 'Comment',
                details: message,
                performer: userId,
                is_internal: isInternal,
                timestamp: new Date().toISOString()
            }])
            .select()
            .single();

        if (error) throw error;

        // Notify the "other party"
        // 1. Get the ticket details to find owner and agent
        const { data: ticket } = await supabase.from('complaints').select('user_id, assigned_to').eq('id', complaintId).single();

        if (ticket) {
            // If sender is customer, notify agent
            if (userId === ticket.user_id && ticket.assigned_to) {
                await supabase.from('notifications').insert([{
                    user_id: ticket.assigned_to,
                    message: `New comment on Ticket #${complaintId.substring(0, 8)}`,
                }]);
            }
            // If sender is agent, notify customer
            if (userId === ticket.assigned_to || userId !== ticket.user_id) {
                await supabase.from('notifications').insert([{
                    user_id: ticket.user_id,
                    message: `New response on Ticket #${complaintId.substring(0, 8)}`,
                }]);
            }
        }

        return data;
    },

    triggerSLAWarning: async (complaintId, userId) => {
        // 1. Check if already warned
        const { data: existing } = await supabase
            .from('complaint_history')
            .select('id')
            .eq('complaint_id', complaintId)
            .eq('action', 'SLA Warning')
            .maybeSingle();

        if (existing) return;

        // 2. Add to History
        await supabase.from('complaint_history').insert([{
            complaint_id: complaintId,
            action: 'SLA Warning',
            details: 'Ticket has breached the assigned SLA deadline.',
            performer: 'System',
            timestamp: new Date().toISOString()
        }]);

        // 3. Notify Agent
        const { data: ticket } = await supabase.from('complaints').select('assigned_to').eq('id', complaintId).single();
        if (ticket?.assigned_to) {
            await supabase.from('notifications').insert([{
                user_id: ticket.assigned_to,
                message: `⚠️ Ticket #${complaintId.substring(0, 8)} has breached SLA!`,
            }]);
        }
    },

    getReportSubscription: async (userId) => {
        const { data, error } = await supabase
            .from('report_subscriptions')
            .select('*')
            .eq('user_id', userId)
            .single();
        if (error && error.code !== 'PGRST116') throw error; // Allow "not found"
        return data;
    },

    updateReportSubscription: async (userId, settings) => {
        // Build payload dynamically to avoid errors if column is missing
        const payload = {
            user_id: userId,
            ...settings
        };
        // Only add updated_at if we are sure it's there (we just added it in reporting_fix.sql)
        payload.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('report_subscriptions')
            .upsert(payload, { onConflict: 'user_id' })
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    getReportRecipients: async (userId) => {
        const { data, error } = await supabase
            .from('report_recipients')
            .select('*')
            .eq('user_id', userId);
        if (error) throw error;
        return data;
    },

    addReportRecipient: async (userId, email) => {
        const { data, error } = await supabase
            .from('report_recipients')
            .insert([{ user_id: userId, email }])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    removeReportRecipient: async (id) => {
        const { error } = await supabase
            .from('report_recipients')
            .delete()
            .eq('id', id);
        if (error) throw error;
    },

    // --- Audit & Security ---
    logSystemEvent: async (userId, eventType, details) => {
        await supabase.from('system_audit_logs').insert([{
            user_id: userId,
            event_type: eventType,
            details: details,
            created_at: new Date().toISOString()
        }]);
    },

    getSystemAuditLogs: async () => {
        const { data, error } = await supabase
            .from('system_audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);
        if (error) throw error;
        return data;
    },

    // --- Compliance & Retention ---
    getComplianceSettings: async () => {
        const { data, error } = await supabase
            .from('compliance_settings')
            .select('*')
            .eq('id', 'global')
            .single();
        if (error) throw error;
        return data;
    },

    updateComplianceSettings: async (settings) => {
        const { data, error } = await supabase
            .from('compliance_settings')
            .update({ ...settings, updated_at: new Date().toISOString() })
            .eq('id', 'global')
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    exportUserArchive: async (userId) => {
        // Fetch everything related to this user
        const [profile, complaints, notifications] = await Promise.all([
            supabase.from('users').select('*').eq('id', userId).single(),
            supabase.from('complaints').select('*, complaint_history(*)').eq('user_id', userId),
            supabase.from('notifications').select('*').eq('user_id', userId)
        ]);

        const archive = {
            exported_at: new Date().toISOString(),
            user_profile: profile.data,
            complaints: complaints.data,
            notifications: notifications.data
        };

        // Create Blob and trigger download
        const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `user_archive_${userId}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    purgeOldAttachments: async (days = 365) => {
        // 1. Find complaints that are Resolved/Closed and older than X days
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const { data: oldComplaints, error: fetchError } = await supabase
            .from('complaints')
            .select('id, attachments')
            .in('status', ['Resolved', 'Closed'])
            .lt('updated_at', cutoffDate.toISOString());

        if (fetchError) throw fetchError;
        if (!oldComplaints || oldComplaints.length === 0) return { count: 0 };

        // 2. Collect all attachment paths
        const allPaths = oldComplaints.flatMap(c => c.attachments || []);

        if (allPaths.length > 0) {
            // 3. Remove from Storage
            const { error: storageError } = await supabase.storage
                .from('attachments')
                .remove(allPaths);

            if (storageError) console.error("Storage purge error:", storageError);

            // 4. Clear paths in database
            const ids = oldComplaints.map(c => c.id);
            const { error: dbError } = await supabase
                .from('complaints')
                .update({ attachments: [] })
                .in('id', ids);

            if (dbError) throw dbError;
        }

        return { count: allPaths.length, ticketCount: oldComplaints.length };
    }
};
