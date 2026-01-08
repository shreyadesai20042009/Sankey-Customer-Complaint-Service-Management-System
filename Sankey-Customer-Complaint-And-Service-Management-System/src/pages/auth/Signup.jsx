import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { ShieldCheck, User, Mail, Lock, ArrowRight, Eye, EyeOff, LayoutGrid, Headset } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Signup = () => {
    const navigate = useNavigate();
    const { login } = useAuth(); // We might use this to auto-login after signup

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'customer'
    });

    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleRoleSelect = (role) => {
        setFormData({ ...formData, role });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            // 1. Strict Email Format Validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(formData.email)) {
                throw new Error("Please enter a valid email address (e.g., user@example.com).");
            }

            // 2. Validate Fields
            if (!formData.name || !formData.password) {
                throw new Error("Please fill in all fields.");
            }
            if (formData.password.length < 6) {
                throw new Error("Password must be at least 6 characters long.");
            }

            console.log("Sending signup request...", formData);
            await api.signup({
                ...formData,
                email: formData.email.trim(),
                name: formData.name.trim(),
                phone: formData.phone.trim()
            });

            // Auto login after signup
            await login(formData.email.trim(), formData.password);

            alert("Account created successfully!");
            navigate(`/${formData.role}/dashboard`);
        } catch (err) {
            console.error(err);
            let msg = err.message || "Failed to create account.";

            // 3. User Friendly Duplicate Email Error
            if (msg.includes("duplicate key value") || msg.includes("unique constrain")) {
                msg = "This email is already registered. Please sign in instead.";
            }

            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen bg-gray-50">
            {/* Left Partition - Branding (Same as Login for consistency) */}
            <div className="hidden lg:flex lg:w-1/2 relative bg-gray-900 overflow-hidden">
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
                        Join the <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                            Revolution.
                        </span>
                    </h2>

                    <p className="text-lg text-gray-300 mb-8 max-w-md leading-relaxed">
                        Create an account to start managing your services or helping customers resolve their issues efficiently.
                    </p>
                </div>
            </div>

            {/* Right Partition - Signup Form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-gray-50 relative z-30">
                {/* Mobile Background Blobs */}
                <div className="lg:hidden absolute top-0 right-0 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
                <div className="lg:hidden absolute bottom-0 left-0 w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>

                <div className="bg-white/80 backdrop-blur-xl w-full max-w-md p-8 md:p-10 rounded-3xl shadow-2xl border border-white/50 relative z-50 transition-all duration-300 hover:shadow-indigo-100/50">

                    <div className="text-center mb-8">
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 mb-4 shadow-sm">
                            <ShieldCheck size={24} />
                        </div>
                        <h3 className="text-3xl font-extrabold text-gray-900 mb-2 tracking-tight">Create Account</h3>
                        <p className="text-gray-500 font-medium">Get started with your free account today</p>
                    </div>

                    {/* Role Selection */}
                    <div className="grid grid-cols-3 gap-3 mb-6 p-1 bg-gray-50/80 rounded-2xl border border-gray-100">
                        {[
                            { id: 'customer', label: 'Customer', icon: User },
                            { id: 'agent', label: 'Agent', icon: Headset },
                            { id: 'admin', label: 'Admin', icon: LayoutGrid }
                        ].map((role) => (
                            <button
                                key={role.id}
                                type="button"
                                onClick={() => handleRoleSelect(role.id)}
                                className={`flex flex-col items-center justify-center py-3 px-2 rounded-xl border transition-all duration-300 ease-out group relative overflow-hidden ${formData.role === role.id
                                    ? 'bg-white border-gray-200 shadow-md scale-100'
                                    : 'bg-transparent border-transparent hover:bg-white/50 hover:border-gray-200'
                                    }`}
                            >
                                <div className={`absolute inset-0 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 opacity-0 transition-opacity ${formData.role === role.id ? 'opacity-100' : ''}`} />
                                <role.icon
                                    size={20}
                                    className={`mb-1.5 relative z-10 transition-colors duration-300 ${formData.role === role.id ? 'text-indigo-600' : 'text-gray-400 group-hover:text-indigo-500'
                                        }`}
                                />
                                <span className={`text-xs font-bold relative z-10 ${formData.role === role.id ? 'text-indigo-950' : 'text-gray-500 group-hover:text-gray-700'
                                    }`}>
                                    {role.label}
                                </span>
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-1">
                            <label className="block text-sm font-bold text-gray-700 ml-1">Full Name</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    name="name"
                                    required
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="block w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl focus:ring-[3px] focus:ring-indigo-100 focus:border-indigo-500 bg-gray-50/30 text-gray-900 placeholder-gray-400 transition-all duration-200 hover:bg-white hover:border-indigo-300"
                                    placeholder="John Doe"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="block text-sm font-bold text-gray-700 ml-1">Email address</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Mail className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="email"
                                    name="email"
                                    required
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="block w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl focus:ring-[3px] focus:ring-indigo-100 focus:border-indigo-500 bg-gray-50/30 text-gray-900 placeholder-gray-400 transition-all duration-200 hover:bg-white hover:border-indigo-300"
                                    placeholder="name@company.com"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="block text-sm font-bold text-gray-700 ml-1">Phone Number (Optional)</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Headset className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type="tel"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    className="block w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl focus:ring-[3px] focus:ring-indigo-100 focus:border-indigo-500 bg-gray-50/30 text-gray-900 placeholder-gray-400 transition-all duration-200 hover:bg-white hover:border-indigo-300"
                                    placeholder="+1 (555) 000-0000"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="block text-sm font-bold text-gray-700 ml-1">Password</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    required
                                    value={formData.password}
                                    onChange={handleChange}
                                    className="block w-full pl-11 pr-12 py-3.5 border border-gray-200 rounded-2xl focus:ring-[3px] focus:ring-indigo-100 focus:border-indigo-500 bg-gray-50/30 text-gray-900 placeholder-gray-400 transition-all duration-200 hover:bg-white hover:border-indigo-300"
                                    placeholder="Create a password"
                                    minLength={6}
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
                                {loading ? 'Creating Account...' : 'Create Account'}
                                {!loading && <ArrowRight className="h-4 w-4" />}
                            </span>
                        </button>
                    </form>

                    <div className="mt-8 text-center">
                        <p className="text-sm text-gray-500 font-medium">
                            Already have an account?{' '}
                            <Link to="/login" className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline transition-all">
                                Sign In
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Signup;
