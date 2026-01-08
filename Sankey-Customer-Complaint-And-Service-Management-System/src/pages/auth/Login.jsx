import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ShieldCheck, User, Headset, LayoutGrid, Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [selectedRole, setSelectedRole] = useState('customer'); // Default active tab
    const [showPassword, setShowPassword] = useState(false);
    const [activeTab, setActiveTab] = useState('customer');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();

    // Pre-fill logic specific to the modern design's tabs
    const handleRoleSelect = (role) => {
        setActiveTab(role);
        setSelectedRole(role);
        // Auto-fill for convenience (would remove in prod)
        if (role === 'customer') {
            setEmail('customer@example.com');
            setPassword('password');
        } else if (role === 'agent') {
            setEmail('agent@example.com');
            setPassword('password');
        } else if (role === 'admin') {
            setEmail('admin@example.com');
            setPassword('password');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            // Soft Validation: Allow Email or Phone
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            const phoneRegex = /^\+?[\d\s-]{10,15}$/;
            if (!emailRegex.test(email) && !phoneRegex.test(email)) {
                throw new Error("Please enter a valid email address or phone number.");
            }

            // In a real app we'd pass the role or let the backend determine it. 
            // Here we just login with the creds, but we check if the user matches the selected role for UX consistency
            const user = await login(email.trim(), password);

            // Optional: Check if logged in user actually matches the selected tab role
            // For this mock, the creds determine the user, so we just redirect based on the *actual* user role returned
            setTimeout(() => {
                if (user.role === 'customer') navigate('/customer/dashboard');
                else if (user.role === 'agent') navigate('/agent/dashboard');
                else if (user.role === 'admin') navigate('/admin/dashboard');
            }, 500); // Fake delay for smooth button transition
        } catch (err) {
            console.error('Login Form Error:', err);
            setError(err.message || 'Something went wrong during login');
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen bg-gray-50">
            {/* Left Partition - Branding */}
            <div className="hidden lg:flex lg:w-1/2 relative bg-gray-900 overflow-hidden">
                {/* Abstract Background Elements */}
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-900 to-gray-900 opacity-90 z-10"></div>
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
                <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>

                <div className="relative z-20 flex flex-col justify-center px-12 lg:px-20 text-white w-full">
                    <div className="mb-12 flex items-center gap-3">
                        <div className="bg-white/10 p-2 rounded-lg backdrop-blur-sm">
                            <ShieldCheck size={32} className="text-indigo-400" />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight">CCSMS Platform</h1>
                    </div>

                    <h2 className="text-5xl font-extrabold leading-tight mb-6">
                        Resolve Issues <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                            Faster & Better.
                        </span>
                    </h2>

                    <p className="text-lg text-gray-300 mb-8 max-w-md leading-relaxed">
                        The next-generation platform for customer service. Track complaints, manage tickets, and ensure satisfaction with our automated workflows.
                    </p>

                    {/* Social Proofish Design */}
                    <div className="flex items-center gap-4 mt-8">
                        <div className="flex -space-x-4">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="w-10 h-10 rounded-full border-2 border-gray-900 bg-gray-700 flex items-center justify-center text-xs font-semibold overflow-hidden">
                                    <img src={`https://i.pravatar.cc/100?img=${i + 10}`} alt="User" />
                                </div>
                            ))}
                        </div>
                        <div>
                            <p className="text-sm font-bold">10k+ Users</p>
                            <p className="text-xs text-gray-400">Trust our platform</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Partition - Login Form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-gray-50 relative">
                {/* Mobile Background Blobs (visible only on small screens) */}
                <div className="lg:hidden absolute top-0 right-0 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
                <div className="lg:hidden absolute bottom-0 left-0 w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>

                <div className="bg-white/80 backdrop-blur-xl w-full max-w-md p-8 md:p-10 rounded-3xl shadow-2xl border border-white/50 relative z-10 transition-all duration-300 hover:shadow-indigo-100/50">

                    {/* Center Header */}
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 mb-4 shadow-sm">
                            <User size={24} />
                        </div>
                        <h3 className="text-3xl font-extrabold text-gray-900 mb-2 tracking-tight">Welcome Back</h3>
                        <p className="text-gray-500 font-medium">Sign in to continue to your dashboard</p>
                    </div>

                    {/* Role Tabs */}
                    <div className="grid grid-cols-3 gap-3 mb-8 p-1 bg-gray-50/80 rounded-2xl border border-gray-100">
                        {[
                            { id: 'customer', label: 'Customer', icon: User },
                            { id: 'agent', label: 'Agent', icon: Headset },
                            { id: 'admin', label: 'Admin', icon: LayoutGrid }
                        ].map((role) => (
                            <button
                                key={role.id}
                                onClick={() => handleRoleSelect(role.id)}
                                className={`flex flex-col items-center justify-center py-3 px-2 rounded-xl border transition-all duration-300 ease-out group relative overflow-hidden ${activeTab === role.id
                                    ? 'bg-white border-gray-200 shadow-md scale-100'
                                    : 'bg-transparent border-transparent hover:bg-white/50 hover:border-gray-200'
                                    }`}
                            >
                                <div className={`absolute inset-0 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 opacity-0 transition-opacity ${activeTab === role.id ? 'opacity-100' : ''}`} />
                                <role.icon
                                    size={22}
                                    className={`mb-1.5 relative z-10 transition-colors duration-300 ${activeTab === role.id ? 'text-indigo-600' : 'text-gray-400 group-hover:text-indigo-500'
                                        }`}
                                />
                                <span className={`text-xs font-bold relative z-10 ${activeTab === role.id ? 'text-indigo-950' : 'text-gray-500 group-hover:text-gray-700'
                                    }`}>
                                    {role.label}
                                </span>
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-1">
                            <label className="block text-sm font-bold text-gray-700 ml-1">Email or Phone</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Mail className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="block w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl focus:ring-[3px] focus:ring-indigo-100 focus:border-indigo-500 bg-gray-50/30 text-gray-900 placeholder-gray-400 transition-all duration-200 hover:bg-white hover:border-indigo-300"
                                    placeholder="email@example.com or phone"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <div className="flex justify-between items-center ml-1">
                                <label className="block text-sm font-bold text-gray-700">Password</label>
                                <a href="#" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline">Forgot password?</a>
                            </div>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="block w-full pl-11 pr-12 py-3.5 border border-gray-200 rounded-2xl focus:ring-[3px] focus:ring-indigo-100 focus:border-indigo-500 bg-gray-50/30 text-gray-900 placeholder-gray-400 transition-all duration-200 hover:bg-white hover:border-indigo-300"
                                    placeholder="••••••••"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-indigo-600 focus:outline-none transition-colors"
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="flex items-center gap-3 rounded-2xl bg-red-50/80 p-4 border border-red-100 text-sm text-red-700 animate-pulse">
                                <div className="min-w-[4px] h-4 bg-red-500 rounded-full"></div>
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full relative overflow-hidden flex items-center justify-center py-4 px-4 border border-transparent rounded-2xl shadow-lg shadow-indigo-500/20 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-indigo-800 hover:from-indigo-700 hover:to-indigo-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/30 transition-all duration-300 transform hover:-translate-y-0.5"
                        >
                            <span className="relative z-10 flex items-center gap-2">
                                {loading ? 'Signing in...' : 'Sign In to Dashboard'}
                                {!loading && <ArrowRight className="h-4 w-4" />}
                            </span>
                        </button>
                    </form>

                    <div className="mt-8 text-center">
                        <p className="text-sm text-gray-500 font-medium">
                            Don't have an account?{' '}
                            <Link to="/signup" className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline transition-all">
                                Create Account
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
