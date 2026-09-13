import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';

const PublicOnlyRoute = () => {
    const { user, userType, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <Loader2 className="h-10 w-10 text-orange-500 animate-spin" />
            </div>
        );
    }

    if (user) {
        // Redirect authenticated user to their role-specific dashboard
        if (userType === 'vendor') return <Navigate to="/dashboard/vendor" replace />;
        if (userType === 'supplier') return <Navigate to="/dashboard/supplier" replace />;
        if (userType === 'admin') return <Navigate to="/dashboard/admin" replace />;
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
};

export default PublicOnlyRoute;
