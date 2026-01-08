import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { User, Mail, Shield, Camera, CheckCircle, AlertCircle } from 'lucide-react';

const Profile = () => {
    const { user, login } = useAuth(); // We might use login/setUser to update context state
    const [formData, setFormData] = useState({
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        avatar: user?.avatar || '',
        role: user?.role || '',
        preferences: user?.preferences || {
            notifications: { email: true, sms: false, push: true },
            privacy: { visible_to_agents: false }
        }
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setMessage({ type: '', text: '' });

        try {
            const updatedUser = await api.updateProfile(user.id, {
                name: formData.name,
                phone: formData.phone,
                avatar: formData.avatar,
                preferences: formData.preferences
            });
            setMessage({ type: 'success', text: 'Profile updated successfully!' });
        } catch (err) {
            setMessage({ type: 'error', text: 'Failed to update profile.' });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto">
            <h1 className="text-2xl font-bold text-gray-900 mb-6">My Profile</h1>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* ID Card */}
                <div className="md:col-span-1">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col items-center text-center h-full">
                        <div className="relative mb-4 group">
                            <img
                                src={formData.avatar || user.avatar}
                                alt="Profile"
                                className="w-32 h-32 rounded-full border-4 border-indigo-50 object-cover"
                            />
                            <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                <Camera className="text-white" size={24} />
                            </div>
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">{formData.name}</h2>
                        <p className="text-sm text-gray-500 mb-4">{user.email}</p>

                        <div className="inline-flex items-center px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold capitalize">
                            <Shield size={12} className="mr-1" />
                            {user.role} Account
                        </div>
                    </div>
                </div>

                {/* Edit Form & Settings Wrapper */}
                <div className="md:col-span-2">
                    <form onSubmit={handleSubmit} className="space-y-8">
                        {/* Edit Information Card */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                            <h3 className="text-lg font-bold text-gray-900 mb-6">Edit Information</h3>

                            {message.text && (
                                <div className={`mb-6 p-4 rounded-lg flex items-start ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                                    {message.type === 'success' ? <CheckCircle className="h-5 w-5 mr-3 mt-0.5" /> : <AlertCircle className="h-5 w-5 mr-3 mt-0.5" />}
                                    <span>{message.text}</span>
                                </div>
                            )}

                            <div className="space-y-6">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Display Name</label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <User className="h-5 w-5 text-gray-400" />
                                        </div>
                                        <input
                                            type="text"
                                            name="name"
                                            required
                                            value={formData.name}
                                            onChange={handleChange}
                                            className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Mail className="h-5 w-5 text-gray-400" />
                                        </div>
                                        <input
                                            type="email"
                                            disabled
                                            value={formData.email}
                                            className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed"
                                            title="Email cannot be changed"
                                        />
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1 ml-1">Email cannot be changed contact admin.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number</label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Shield className="h-5 w-5 text-gray-400" />
                                        </div>
                                        <input
                                            type="tel"
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handleChange}
                                            placeholder="+1 (555) 000-0000"
                                            className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Avatar URL</label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Camera className="h-5 w-5 text-gray-400" />
                                        </div>
                                        <input
                                            type="url"
                                            name="avatar"
                                            value={formData.avatar}
                                            onChange={handleChange}
                                            placeholder="https://example.com/image.png"
                                            className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                        />
                                    </div>
                                </div>

                                <div className="pt-4 flex justify-end">
                                    <button
                                        type="submit"
                                        className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting ? 'Saving...' : 'Save All Changes'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Preferences & Settings Card */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                            <h3 className="text-lg font-bold text-gray-900 mb-6">Preferences & Settings</h3>
                            <div className="space-y-6">
                                <div>
                                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Notification Channels</h4>
                                    <div className="space-y-3">
                                        <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                            <span className="text-sm text-gray-700">Email Notifications</span>
                                            <input
                                                type="checkbox"
                                                checked={formData.preferences.notifications.email}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    preferences: {
                                                        ...formData.preferences,
                                                        notifications: { ...formData.preferences.notifications, email: e.target.checked }
                                                    }
                                                })}
                                                className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                            <span className="text-sm text-gray-700">SMS Alerts</span>
                                            <input
                                                type="checkbox"
                                                checked={formData.preferences.notifications.sms}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    preferences: {
                                                        ...formData.preferences,
                                                        notifications: { ...formData.preferences.notifications, sms: e.target.checked }
                                                    }
                                                })}
                                                className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                            <span className="text-sm text-gray-700">Push Notifications</span>
                                            <input
                                                type="checkbox"
                                                checked={formData.preferences.notifications.push}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    preferences: {
                                                        ...formData.preferences,
                                                        notifications: { ...formData.preferences.notifications, push: e.target.checked }
                                                    }
                                                })}
                                                className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Privacy Settings</h4>
                                    <label className="flex items-center gap-3">
                                        <input
                                            type="checkbox"
                                            checked={formData.preferences.privacy.visible_to_agents}
                                            onChange={(e) => setFormData({
                                                ...formData,
                                                preferences: {
                                                    ...formData.preferences,
                                                    privacy: { ...formData.preferences.privacy, visible_to_agents: e.target.checked }
                                                }
                                            })}
                                            className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                        />
                                        <span className="text-sm text-gray-600">Make my profile visible to other agents</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </form>
                </div>

            </div>
        </div>
    );
};

export default Profile;
