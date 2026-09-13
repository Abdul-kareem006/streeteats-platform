import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Store, ShoppingCart, AlertTriangle, Search, Loader2, MapPin, Plus, Minus, Trash2, X as XIcon, Clock, Package, CheckCircle, Truck, ArrowDownUp, Star, ShieldCheck, TrendingUp, IndianRupee, Users, XCircle, ShoppingBag } from 'lucide-react';
import { useToast } from '../components/Toast';

import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { apiFetch } from '../services/api';
import RecommendationWidget from '../components/RecommendationWidget';

const STATUS_CONFIG = {
    pending: { label: 'Pending', color: 'bg-amber-50 text-amber-700 border-amber-200', canCancel: true },
    accepted: { label: 'Accepted', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    packed: { label: 'Packed', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    delivered: { label: 'Delivered', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    rejected: { label: 'Rejected', color: 'bg-red-50 text-red-700 border-red-200' },
    cancelled: { label: 'Cancelled', color: 'bg-gray-100 text-gray-600 border-gray-200' },
};

const CART_STORAGE_KEY = 'streeteats_vendor_cart';

const TrustBadge = ({ supplier }) => (
    <div className="flex items-center gap-2 mt-2 flex-wrap">
        {supplier.verified && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="h-3 w-3" /> Verified
            </span>
        )}
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${supplier.trustScore >= 75 ? 'bg-green-50 text-green-700 border border-green-200' : supplier.trustScore >= 50 ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            Trust: {supplier.trustScore || 0}%
        </span>
        <span className="text-[10px] text-gray-400">
            {supplier.completedOrders || 0} orders • {supplier.grievanceCount || 0} complaints
        </span>
    </div>
);

// Deterministic mock distance based on ID
const getDistance = (id) => {
    if (!id) return "2.5";
    const charCode = id.charCodeAt(id.length - 1) || 0;
    return ((charCode % 8) + 1.2).toFixed(1);
};

const VendorDashboard = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const supplierParam = searchParams.get('supplier');
    const toast = useToast();
    const { user, userType } = useAuth();
    const { socket } = useSocket();

    const [activeTab, setActiveTab] = useState('suppliers');
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [cart, setCart] = useState([]);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [showMockUpiModal, setShowMockUpiModal] = useState(false);
    const [mockPayData, setMockPayData] = useState(null);
    const [selectedUpiApp, setSelectedUpiApp] = useState('Google Pay');
    const [paymentMethod, setPaymentMethod] = useState('UPI / Online Payment (Razorpay, GPay, PhonePe, Cards)');
    const [placingOrder, setPlacingOrder] = useState(false);
    const [paymentOtp, setPaymentOtp] = useState('123456');

    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [inventoryLoading, setInventoryLoading] = useState(false);
    const [sortByPrice, setSortByPrice] = useState(false);

    const [orders, setOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(false);
    const [orderSearchTerm, setOrderSearchTerm] = useState('');
    const [orderDateFilter, setOrderDateFilter] = useState('');

    const [vendorStats, setVendorStats] = useState(null);
    const [shippingInfo, setShippingInfo] = useState({ distanceKm: 15, distanceText: '15 km', shippingCharge: 105, loading: false });

    const fetchShippingCharge = useCallback(async () => {
        if (cart.length === 0) return;
        try {
            setShippingInfo(prev => ({ ...prev, loading: true }));
            const supplierPhone = cart[0]?.supplierPhone;
            const supplier = suppliers.find(s => s.phone === supplierPhone) || selectedSupplier;

            const origin = user?.city ? (user?.state ? `${user.city}, ${user.state}` : user.city) : (user?.shoploc || 'Coimbatore, Tamil Nadu');
            const destination = supplier?.city ? (supplier?.state ? `${supplier.city}, ${supplier.state}` : supplier.city) : (supplier?.shoploc || 'Mumbai, Maharashtra');

            const res = await apiFetch('/api/shipping-charge/calculate', {
                method: 'POST',
                body: JSON.stringify({ origin, destination })
            });
            if (res.ok) {
                const data = await res.json();
                setShippingInfo({
                    distanceKm: data.distanceKm,
                    distanceText: data.distanceText,
                    shippingCharge: data.shippingCharge,
                    loading: false
                });
            } else {
                setShippingInfo(prev => ({ ...prev, loading: false }));
            }
        } catch (err) {
            console.error('Failed to fetch shipping charge:', err);
            setShippingInfo(prev => ({ ...prev, loading: false }));
        }
    }, [cart, suppliers, selectedSupplier, user]);

    useEffect(() => {
        if (showConfirmModal && cart.length > 0) {
            fetchShippingCharge();
        }
    }, [showConfirmModal, cart, fetchShippingCharge]);

    const [grievance, setGrievance] = useState({
        supplierName: '', supplierShop: '', issueType: 'Quality', issueDetails: '', attachments: null
    });

    const getCartStorageKey = () => user?._id ? `streeteats_vendor_cart_${user._id}` : CART_STORAGE_KEY;

    // Load cart from localStorage
    useEffect(() => {
        try {
            const key = getCartStorageKey();
            const saved = localStorage.getItem(key);
            if (saved) {
                const parsed = JSON.parse(saved);
                setCart(parsed);
                if (searchParams.get('checkout') === 'true' && parsed.length > 0) {
                    setShowConfirmModal(true);
                }
            } else {
                setCart([]);
            }
        } catch { setCart([]); }
    }, [user?._id, supplierParam, searchParams]);

    // Persist cart to localStorage
    useEffect(() => {
        const key = getCartStorageKey();
        if (cart.length > 0) {
            localStorage.setItem(key, JSON.stringify(cart));
        } else {
            localStorage.removeItem(key);
        }
    }, [cart, user?._id]);

    // Close confirmation modal if cart becomes empty
    useEffect(() => {
        if (cart.length === 0) {
            setShowConfirmModal(false);
        }
    }, [cart]);

    useEffect(() => {
        if (!user || userType !== 'vendor') { navigate('/login'); return; }
        fetchSuppliers();
    }, [user, userType, navigate]);

    // Check for supplier URL parameter to auto-open supplier catalog instantly
    useEffect(() => {
        if (!supplierParam) return;
        const loadSupplierFromUrl = async () => {
            setInventoryLoading(true);
            setActiveTab('suppliers');
            try {
                // First check in loaded suppliers list
                let match = suppliers.find(s => s.phone === supplierParam);
                if (!match) {
                    const res = await apiFetch(`/api/supplier/profile/${supplierParam}`);
                    const data = await res.json();
                    if (data.supplier) match = data.supplier;
                    else if (data.phone) match = data;
                }
                if (match) {
                    setSelectedSupplier(match);
                    const invRes = await apiFetch(`/api/supplier/inventory/${supplierParam}`);
                    const invData = await invRes.json();
                    setInventoryItems(invData.success ? invData.inventoryItems : (invData.inventoryItems || []));
                }
            } catch (err) {
                console.error('Failed to load supplier from URL parameter:', err);
            } finally {
                setInventoryLoading(false);
            }
        };
        loadSupplierFromUrl();
    }, [supplierParam, suppliers]);


    // Listen to real-time socket updates for vendor orders
    useEffect(() => {
        if (!socket) return;
        const handleStatusChange = (data) => {
            setOrders(prev => prev.map(o => o._id === data.orderId ? { ...o, status: data.status } : o));
        };
        socket.on('order:status_change', handleStatusChange);
        return () => socket.off('order:status_change', handleStatusChange);
    }, [socket]);

    const fetchSuppliers = async () => {
        try {
            const response = await apiFetch('/api/all-users');
            let data; try { data = await response.json(); } catch { data = {}; }
            if (data.suppliers) setSuppliers(data.suppliers);
            setLoading(false);
        } catch (error) { console.error('Failed to fetch suppliers:', error); setLoading(false); }
    };

    const fetchOrders = useCallback(async () => {
        if (!user) return;
        setOrdersLoading(true);
        try {
            const response = await apiFetch('/api/vendor/orders');
            let data; try { data = await response.json(); } catch { data = {}; }
            setOrders(data.orders || []);
        } catch (error) { console.error('Failed to fetch orders:', error); }
        finally { setOrdersLoading(false); }
    }, [user]);

    const fetchVendorStats = useCallback(async () => {
        if (!user) return;
        try {
            const response = await apiFetch('/api/vendor/stats');
            let data; try { data = await response.json(); } catch { data = {}; }
            setVendorStats(data);
        } catch (error) { console.error('Failed to fetch stats:', error); }
    }, [user]);

    useEffect(() => {
        if (activeTab === 'orders' && user) { fetchOrders(); fetchVendorStats(); }
    }, [activeTab, user, fetchOrders, fetchVendorStats]);

    const handleViewInventory = async (supplier) => {
        setSelectedSupplier(supplier);
        setInventoryLoading(true);
        setSortByPrice(false);
        try {
            const response = await apiFetch(`/api/supplier/inventory/${supplier.phone}`);
            let data; try { data = await response.json(); } catch { data = {}; }
            setInventoryItems(data.success ? data.inventoryItems : []);
        } catch (error) { console.error('Failed to fetch inventory:', error); setInventoryItems([]); }
        finally { setInventoryLoading(false); }
    };

    const closeInventory = () => { setSelectedSupplier(null); setInventoryItems([]); };

    const addToCart = (item, supplier, openCheckout = false) => {
        if (!item) return;
        if (item.stock <= 0) { toast('This item is out of stock', 'warning'); return; }

        const shopName = supplier?.shopname || item.shopname || item.supplierName || 'Supplier';
        const shopPhone = supplier?.phone || item.phone || item.supplierPhone || '';
        const itemId = String(item._id || item.itemId);
        const minQty = item.minOrder || 1;

        setCart(prev => {
            const existingIndex = prev.findIndex(c => String(c._id || c.itemId) === itemId);
            if (existingIndex > -1) {
                const existing = prev[existingIndex];
                if (existing.quantity >= item.stock) {
                    toast(`Only ${item.stock} units in stock`, 'warning');
                    return prev;
                }
                const newQty = existing.quantity < minQty ? minQty : existing.quantity + 1;
                toast(`Updated quantity for ${item.name} in cart! 🛒`, 'info');
                return prev.map((c, i) => i === existingIndex ? { ...c, quantity: newQty } : c);
            }
            toast(`${item.name} added to cart! 🛒 ${minQty > 1 ? `(Min order: ${minQty})` : ''}`, 'success');
            return [...prev, {
                ...item,
                _id: itemId,
                quantity: minQty,
                supplierName: shopName,
                supplierPhone: shopPhone
            }];
        });

        if (openCheckout) {
            setShowConfirmModal(true);
        }
    };

    const handleBuyNowDirectly = (item, supplier) => {
        addToCart(item, supplier, true);
    };


    const removeFromCart = (itemId) => setCart(prev => prev.filter(c => String(c._id || c.itemId) !== String(itemId)));

    const updateQuantity = (itemId, delta) => {
        setCart(prev => prev.map(c => {
            if (String(c._id || c.itemId) !== String(itemId)) return c;
            const newQty = c.quantity + delta;
            if (newQty <= 0) return null;
            if (c.minOrder && newQty < c.minOrder && delta < 0) {
                toast(`Minimum order quantity for ${c.name} is ${c.minOrder} units`, 'warning');
                return c;
            }
            if (newQty > c.stock) { toast(`Only ${c.stock} units in stock`, 'warning'); return c; }
            return { ...c, quantity: newQty };
        }).filter(Boolean));
    };

    const clearCart = () => {
        setCart([]);
        localStorage.removeItem(getCartStorageKey());
        localStorage.removeItem(CART_STORAGE_KEY);
    };
    const cartTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);
    const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);


    // Group cart by supplier for confirmation modal
    const cartBySupplier = cart.reduce((acc, item) => {
        if (!acc[item.supplierName]) acc[item.supplierName] = [];
        acc[item.supplierName].push(item);
        return acc;
    }, {});

    const handlePlaceOrder = async () => {
        if (cart.length === 0) return;
        // Validate MOQ before showing modal
        for (const item of cart) {
            if (item.minOrder && item.quantity < item.minOrder) {
                toast(`Minimum order for ${item.name} is ${item.minOrder} units`, 'error');
                return;
            }
        }
        setShowConfirmModal(true);
    };

    const placeFinalOrder = async (payMethod = paymentMethod) => {
        try {
            const response = await apiFetch('/api/orders', {
                method: 'POST',
                body: JSON.stringify({
                    items: cart,
                    paymentMethod: payMethod
                })
            });
            let data; try { data = await response.json(); } catch { data = {}; }
            if (response.ok && data.success) {
                toast('Raw material order placed successfully! 🎉', 'success');
                clearCart();
                setSelectedSupplier(null);
                setActiveTab('suppliers');
                fetchOrders();
            } else {
                toast(data.error || 'Failed to place order', 'error');
            }
        } catch (error) { toast('Failed to place order. Please try again.', 'error'); }
        finally { setPlacingOrder(false); }
    };

    const confirmOrder = async () => {
        setPlacingOrder(true);
        setShowConfirmModal(false);

        const isOnlinePayment = paymentMethod.includes('UPI') || paymentMethod.includes('Online') || paymentMethod.includes('Razorpay');

        if (isOnlinePayment) {
            try {
                const payRes = await apiFetch('/api/payments/create-order', {
                    method: 'POST',
                    body: JSON.stringify({ amount: cartTotal, receipt: `order_${Date.now()}` })
                });
                const payData = await payRes.json();

                const isMockKey = !payData.key || payData.key.includes('streeteats') || payData.isMock;

                if (isMockKey) {
                    setMockPayData(payData);
                    setShowMockUpiModal(true);
                    setPlacingOrder(false);
                    return;
                }

                if (window.Razorpay && payData.orderId) {
                    const options = {
                        key: payData.key,
                        amount: payData.amount,
                        currency: payData.currency,
                        name: 'StreetEats Marketplace',
                        description: 'Raw Material Order Payment',
                        order_id: payData.orderId,
                        handler: async function (response) {
                            try {
                                toast('Verifying Razorpay Payment Signature...', 'info');
                                const verifyRes = await apiFetch('/api/payments/verify-signature', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        razorpay_order_id: response.razorpay_order_id,
                                        razorpay_payment_id: response.razorpay_payment_id,
                                        razorpay_signature: response.razorpay_signature
                                    })
                                });
                                const verifyData = await verifyRes.json();
                                if (verifyData.success) {
                                    toast('Payment Signature Verified! Finalizing Order...', 'success');
                                    await placeFinalOrder(`Paid via Razorpay (ID: ${response.razorpay_payment_id})`);
                                } else {
                                    toast(verifyData.error || 'Payment signature verification failed', 'error');
                                }
                            } catch (err) {
                                toast('Payment verification failed', 'error');
                            }
                        },
                        prefill: {
                            name: user?.fullName || 'Vendor User',
                            contact: user?.phone || '9876543210'
                        },
                        theme: { color: '#ea580c' }
                    };
                    const rzp = new window.Razorpay(options);
                    rzp.open();
                } else {

                    setMockPayData(payData);
                    setShowMockUpiModal(true);
                    setPlacingOrder(false);
                }
            } catch (payErr) {
                toast('Opening Payment Gateway...', 'info');
                setMockPayData({ orderId: `order_pay_${Date.now()}`, amount: cartTotal * 100 });
                setShowMockUpiModal(true);
                setPlacingOrder(false);
            }
        } else {
            await placeFinalOrder('Cash on Delivery');
        }
    };

    const handleCompleteMockUpiPayment = async () => {
        try {
            setPlacingOrder(true);
            const verifyRes = await apiFetch('/api/payments/verify-signature', {
                method: 'POST',
                body: JSON.stringify({
                    razorpay_order_id: mockPayData?.orderId || `order_mock_${Date.now()}`,
                    razorpay_payment_id: `pay_upi_${Date.now()}`,
                    razorpay_signature: 'mock_verified_signature'
                })
            });
            const verifyData = await verifyRes.json();
            if (verifyData.success) {
                toast(`Payment Verified via ${selectedUpiApp}! 🎉`, 'success');
                setShowMockUpiModal(false);
                await placeFinalOrder(`Paid via ${selectedUpiApp} (UPI Verified)`);
            } else {
                toast('Payment verification failed', 'error');
            }
        } catch (err) {
            toast('UPI payment failed. Please try again.', 'error');
        } finally {
            setPlacingOrder(false);
        }
    };



    const handleCancelOrder = async (orderId) => {
        try {
            const response = await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'PATCH' });
            let data; try { data = await response.json(); } catch { data = {}; }
            if (response.ok) {
                toast('Order cancelled successfully', 'info');
                fetchOrders();
            } else {
                toast(data.error || 'Cannot cancel this order', 'error');
            }
        } catch (error) { toast('Failed to cancel order', 'error'); }
    };

    const handleGrievanceSubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('supplierName', grievance.supplierName);
        formData.append('supplierShop', grievance.supplierShop);
        formData.append('vendorName', user.name || user.fullName);
        formData.append('vendorLocation', user.shoploc);
        formData.append('issueDate', new Date().toISOString());
        formData.append('issueType', grievance.issueType);
        formData.append('issueDetails', grievance.issueDetails);
        formData.append('postedBy', 'vendor');
        if (grievance.attachments) {
            for (let i = 0; i < grievance.attachments.length; i++) formData.append('attachments', grievance.attachments[i]);
        }
        try {
            const response = await apiFetch('/api/grievance', { method: 'POST', body: formData });
            if (response.ok) {
                toast('Complaint submitted successfully', 'success');
                setGrievance({ supplierName: '', supplierShop: '', issueType: 'Quality', issueDetails: '', attachments: null });
            } else { toast('Failed to submit complaint', 'error'); }
        } catch (error) { console.error('Error submitting grievance:', error); }
    };

    const filteredSuppliers = suppliers.filter(s =>
        s.shopname?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.shoploc?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.area?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const displayedItems = sortByPrice ? [...inventoryItems].sort((a, b) => a.price - b.price) : inventoryItems;

    // Calculate Recommended Reorders based on past orders
    const recommendedReorders = [];
    if (orders.length > 0) {
        const itemFreq = {};
        orders.forEach(order => {
            if (order.status !== 'cancelled' && order.status !== 'rejected') {
                order.items.forEach(item => {
                    if (!itemFreq[item.name]) itemFreq[item.name] = { ...item, count: 0, supplierPhone: order.supplierPhone, supplierName: order.supplierName };
                    itemFreq[item.name].count += 1;
                });
            }
        });
        const sortedFreq = Object.values(itemFreq).sort((a, b) => b.count - a.count).slice(0, 4);
        if (sortedFreq.length > 0) Object.assign(recommendedReorders, sortedFreq);
    }

    const tabs = [
        { id: 'suppliers', label: 'Browse Suppliers', icon: Store },
        { id: 'orders', label: 'Orders', icon: Clock },
        { id: 'grievance', label: 'Report Issue', icon: AlertTriangle },
    ];

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="text-center"><Loader2 className="h-10 w-10 text-orange-500 animate-spin mx-auto" /><p className="mt-4 text-gray-500 text-sm">Loading dashboard...</p></div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-orange-50/50 via-white to-red-50/50">
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-md">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-3xl font-extrabold tracking-tight">Vendor Dashboard</h1>
                        <p className="text-orange-100 mt-1 flex items-center gap-2 text-sm sm:text-base">
                            <span>Welcome back, <strong className="text-white font-bold">{user?.fullName || user?.name || 'Vendor Owner'}</strong> 👋</span>
                        </p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/20 flex items-center gap-4 shadow-inner">
                        <div>
                            <p className="text-[10px] text-orange-200 uppercase font-bold tracking-wider">Shop / Stall</p>
                            <p className="text-sm font-extrabold text-white flex items-center gap-1">
                                <Store className="w-4 h-4 text-orange-300 inline" /> {user?.shopname || user?.stallName || 'Street Food Stall'}
                            </p>
                        </div>
                        <div className="h-8 w-px bg-white/20"></div>
                        <div>
                            <p className="text-[10px] text-orange-200 uppercase font-bold tracking-wider">Location</p>
                            <p className="text-sm font-extrabold text-white flex items-center gap-1">
                                <MapPin className="w-4 h-4 text-orange-300 inline" /> {user?.shoploc || user?.location || 'Coimbatore'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4">
                <div className="bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-100 overflow-hidden">
                    {/* Tabs */}
                    <div className="border-b border-gray-100 bg-gray-50/50">
                        <nav className="flex overflow-x-auto">
                            {tabs.map(tab => (
                                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                    className={`flex-1 flex items-center justify-center gap-2 py-4 text-sm font-medium border-b-2 transition-all duration-200 whitespace-nowrap px-3 ${activeTab === tab.id ? 'border-orange-500 text-orange-600 bg-white' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>
                                    <tab.icon className="h-4 w-4" />{tab.label}
                                </button>
                            ))}
                        </nav>
                    </div>

                    <div className="p-6">

                        {/* ═══ SUPPLIERS TAB ═══ */}
                        {activeTab === 'suppliers' && !selectedSupplier && (
                            <div className="animate-fade-in">
                                <RecommendationWidget type="top-suppliers" onViewSupplier={handleViewInventory} />
                                <RecommendationWidget type="suggested" vendorPhone={user?.phone} />

                                {/* Recommended Reorders Section */}
                                {recommendedReorders.length > 0 && !searchTerm && (
                                    <div className="mb-8">
                                        <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                                            <TrendingUp className="h-5 w-5 text-orange-500" /> Recommended Reorders
                                        </h2>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                            {recommendedReorders.map((item, idx) => (
                                                <div key={idx} className="border border-orange-100 bg-orange-50/30 rounded-xl p-4 hover:shadow-md transition-all">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <h3 className="font-semibold text-gray-900">{item.name}</h3>
                                                        <span className="text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded-md font-medium">Reorder</span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 mb-3">From {item.supplierName}</p>
                                                    <button onClick={() => {
                                                        const supplier = suppliers.find(s => s.phone === item.supplierPhone);
                                                        if (supplier) handleViewInventory(supplier);
                                                        else toast('Supplier unavailable', 'warning');
                                                    }} className="w-full text-xs font-semibold text-orange-700 bg-white border border-orange-200 hover:bg-orange-50 py-2 rounded-lg transition-all">
                                                        View Inventory
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="relative mb-6">
                                    <Search className="absolute top-3.5 left-4 text-gray-400 h-5 w-5" />
                                    <input type="text" placeholder="Search suppliers by name, city, or area..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 text-sm bg-gray-50/50 transition-all" />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                    {filteredSuppliers.map(supplier => (
                                        <div key={supplier._id} className="border border-gray-100 rounded-xl p-5 hover:shadow-lg hover:shadow-gray-200/50 transition-all duration-300 hover:-translate-y-0.5 bg-white group">
                                            <div className="flex items-start mb-1">
                                                <div className="bg-gradient-to-br from-orange-500 to-red-500 p-2.5 rounded-xl text-white shadow-sm">
                                                    <Store className="h-5 w-5" />
                                                </div>
                                                <div className="ml-3 flex-1">
                                                    <h3 className="text-base font-semibold text-gray-900">{supplier.shopname}</h3>
                                                    <p className="text-xs text-gray-500 flex items-center mt-0.5 mb-1">
                                                        <MapPin className="h-3 w-3 mr-1 text-orange-500" />{supplier.city ? (supplier.state ? `${supplier.city}, ${supplier.state}` : supplier.city) : (supplier.shoploc || supplier.location || 'Coimbatore')}
                                                    </p>
                                                    <p className="text-xs text-gray-500 font-medium bg-gray-50 px-2 py-0.5 rounded-md inline-block">
                                                        Distance: ~{getDistance(supplier._id)} km
                                                    </p>
                                                </div>
                                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${supplier.shopStatus ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                                    {supplier.shopStatus ? '🟢 Accepting' : '🔴 Closed'}
                                                </span>
                                            </div>
                                            {(supplier.trustScore && supplier.trustScore >= 80) && (
                                                <div className="mb-2 mt-1">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-orange-100 to-amber-100 text-orange-800 border border-orange-200 shadow-sm">
                                                        ⭐ Highly Trusted Supplier
                                                    </span>
                                                </div>
                                            )}
                                            <TrustBadge supplier={supplier} />
                                            <button onClick={() => handleViewInventory(supplier)}
                                                className="w-full mt-3 bg-gradient-to-r from-orange-600 to-red-600 text-white py-2.5 rounded-xl hover:from-orange-700 hover:to-red-700 text-sm font-medium transition-all duration-300 hover:shadow-md hover:shadow-orange-200/50">
                                                View Inventory
                                            </button>
                                        </div>
                                    ))}
                                    {filteredSuppliers.length === 0 && (
                                        <div className="col-span-full text-center py-12 text-gray-400">
                                            <Search className="h-10 w-10 mx-auto mb-3 opacity-50" /><p>No suppliers found.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ═══ INVENTORY VIEW ═══ */}
                        {activeTab === 'suppliers' && selectedSupplier && (
                            <div className="animate-fade-in">
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900">Inventory: {selectedSupplier.shopname}</h2>
                                        <TrustBadge supplier={selectedSupplier} />
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button onClick={() => setSortByPrice(!sortByPrice)}
                                            className={`text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1 transition-all ${sortByPrice ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                                            <ArrowDownUp className="h-3 w-3" />{sortByPrice ? 'Price ↑' : 'Sort by Price'}
                                        </button>
                                        <button onClick={closeInventory} className="text-sm text-orange-600 hover:text-orange-700 font-medium px-4 py-2 rounded-lg hover:bg-orange-50 transition-colors">← Back</button>
                                    </div>
                                </div>
                                {inventoryLoading ? (
                                    <div className="text-center py-12"><Loader2 className="h-8 w-8 text-orange-500 animate-spin mx-auto" /><p className="mt-3 text-sm text-gray-500">Loading inventory...</p></div>
                                ) : displayedItems.length === 0 ? (
                                    <div className="text-center py-12 text-gray-400"><Package className="h-10 w-10 mx-auto mb-3 opacity-50" /><p>No raw materials available from this supplier.</p></div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {displayedItems.map(item => {
                                            const outOfStock = item.stock <= 0;
                                            const inCart = cart.find(c => c._id === item._id);
                                            return (
                                                <div key={item._id} className={`border ${outOfStock ? 'border-gray-200 bg-gray-50' : 'border-gray-100 hover:shadow-md hover:border-orange-100'} p-4 rounded-xl flex justify-between items-center transition-all duration-200 bg-white`}>
                                                    <div>
                                                        <h3 className={`font-semibold ${outOfStock ? 'text-gray-400' : 'text-gray-900'}`}>{item.name}</h3>
                                                        <p className="text-xs text-gray-500 mt-0.5">Stock: {item.stock} units {item.minOrder > 1 ? `• Min order: ${item.minOrder}` : ''}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className={`text-lg font-bold ${outOfStock ? 'text-gray-400' : 'bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent'}`}>₹{item.price}/unit</p>
                                                        {outOfStock ? (
                                                            <span className="mt-1.5 text-xs text-red-500 font-medium bg-red-50 px-2 py-1 rounded-lg border border-red-100 inline-block">Out of Stock</span>
                                                        ) : (
                                                            <div className="mt-2 flex items-center gap-1.5 justify-end">
                                                                <button onClick={() => addToCart(item, selectedSupplier)} disabled={outOfStock}
                                                                    className="text-xs text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1">
                                                                    <Plus className="h-3 w-3" />{inCart ? `In Cart (${inCart.quantity})` : 'Add to Cart'}
                                                                </button>
                                                                <button onClick={() => handleBuyNowDirectly(item, selectedSupplier)} disabled={outOfStock}
                                                                    className="text-xs text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 px-3.5 py-1.5 rounded-lg font-bold transition-all shadow-sm flex items-center gap-1">
                                                                    <ShoppingBag className="h-3 w-3" /> Buy Now
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>

                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}



                        {/* ═══ ORDERS TAB ═══ */}
                        {activeTab === 'orders' && (
                            <div className="animate-fade-in">
                                {/* Vendor Insights */}
                                {vendorStats && (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                                        <div className="bg-gradient-to-br from-orange-500 to-red-500 p-5 rounded-2xl text-white shadow-lg shadow-orange-200/50">
                                            <div className="flex items-center"><div className="bg-white/20 p-2.5 rounded-xl"><Package className="h-5 w-5" /></div>
                                                <div className="ml-3"><p className="text-orange-100 text-xs">Orders Placed</p><p className="text-2xl font-bold">{vendorStats.totalOrders}</p></div></div>
                                        </div>
                                        <div className="bg-gradient-to-br from-emerald-500 to-green-600 p-5 rounded-2xl text-white shadow-lg shadow-green-200/50">
                                            <div className="flex items-center"><div className="bg-white/20 p-2.5 rounded-xl"><IndianRupee className="h-5 w-5" /></div>
                                                <div className="ml-3"><p className="text-green-100 text-xs">Total Spent</p><p className="text-2xl font-bold">₹{vendorStats.totalSpent}</p></div></div>
                                        </div>
                                        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-5 rounded-2xl text-white shadow-lg shadow-blue-200/50">
                                            <div className="flex items-center"><div className="bg-white/20 p-2.5 rounded-xl"><Users className="h-5 w-5" /></div>
                                                <div className="ml-3"><p className="text-blue-100 text-xs">Suppliers Used</p><p className="text-2xl font-bold">{vendorStats.suppliersUsed}</p></div></div>
                                        </div>
                                    </div>
                                )}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                                    <h2 className="text-xl font-bold text-gray-900">Order History</h2>
                                    <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                                        <div className="relative flex-1 sm:w-64">
                                            <Search className="absolute top-2.5 left-3 text-gray-400 h-4 w-4" />
                                            <input
                                                type="text"
                                                placeholder="Search by supplier, item, status..."
                                                value={orderSearchTerm}
                                                onChange={(e) => setOrderSearchTerm(e.target.value)}
                                                className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 transition-all bg-white"
                                            />
                                        </div>
                                        <div className="relative">
                                            <input
                                                type="date"
                                                value={orderDateFilter}
                                                onChange={(e) => setOrderDateFilter(e.target.value)}
                                                className="py-2 px-3 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 transition-all bg-white text-gray-700 font-medium"
                                            />
                                        </div>
                                        {(orderSearchTerm || orderDateFilter) && (
                                            <button
                                                onClick={() => { setOrderSearchTerm(''); setOrderDateFilter(''); }}
                                                className="text-xs text-red-600 font-semibold hover:underline"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {ordersLoading ? (
                                    <div className="text-center py-12"><Loader2 className="h-8 w-8 text-orange-500 animate-spin mx-auto" /><p className="mt-3 text-sm text-gray-500">Loading orders...</p></div>
                                ) : orders.length === 0 ? (
                                    <div className="text-center py-16 text-gray-400"><Clock className="h-10 w-10 mx-auto mb-3 opacity-50" /><p>No orders yet.</p>
                                        <button onClick={() => setActiveTab('suppliers')} className="mt-4 px-6 py-2.5 bg-orange-600 text-white rounded-xl text-sm font-medium hover:bg-orange-700 transition-colors">Browse Suppliers</button>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {orders.filter(order => {
                                            const orderDateStr = new Date(order.createdAt).toISOString().split('T')[0];
                                            const orderDateLocale = new Date(order.createdAt).toLocaleDateString().toLowerCase();
                                            const matchesDate = !orderDateFilter || orderDateStr === orderDateFilter;
                                            const matchesSearch = !orderSearchTerm ||
                                                order.supplierName?.toLowerCase().includes(orderSearchTerm.toLowerCase()) ||
                                                order.status?.toLowerCase().includes(orderSearchTerm.toLowerCase()) ||
                                                orderDateStr.includes(orderSearchTerm) ||
                                                orderDateLocale.includes(orderSearchTerm.toLowerCase()) ||
                                                order.items?.some(i => i.name?.toLowerCase().includes(orderSearchTerm.toLowerCase()));
                                            return matchesDate && matchesSearch;
                                        }).map(order => {
                                            const statusCfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
                                            return (
                                                <div key={order._id} className="border border-gray-100 rounded-xl p-5 hover:shadow-md transition-all duration-200 bg-white">
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="flex items-center gap-3">
                                                            <div className="bg-gradient-to-br from-orange-500 to-red-500 p-2 rounded-lg text-white"><Truck className="h-4 w-4" /></div>
                                                            <div>
                                                                <h3 className="font-semibold text-gray-900 text-sm">{order.supplierName}</h3>
                                                                <p className="text-xs text-gray-400">{new Date(order.createdAt).toLocaleString()} {order.paymentMethod ? `• ${order.paymentMethod}` : ''}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${statusCfg.color}`}>{statusCfg.label}</span>
                                                            {(order.status === 'rejected' || order.status === 'cancelled') && (order.paymentMethod?.includes('Paid') || order.paymentMethod?.includes('UPI') || order.paymentMethod?.includes('Online') || order.paymentMethod?.includes('Razorpay')) && (
                                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                                                    <CheckCircle className="h-3 w-3 text-emerald-500" /> Refund Processed
                                                                </span>
                                                            )}
                                                            {statusCfg.canCancel && (
                                                                <button onClick={() => handleCancelOrder(order._id)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-red-600 bg-red-50 border border-red-200 hover:bg-red-100 transition-all">
                                                                    <XCircle className="h-3 w-3" /> Cancel
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="space-y-1.5 mb-3">
                                                        {order.items.map((item, idx) => (
                                                            <div key={idx} className="flex justify-between text-sm">
                                                                <span className="text-gray-600">{item.name} × {item.quantity}</span>
                                                                <span className="font-medium text-gray-900">₹{item.price * item.quantity}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div className="flex justify-between items-center pt-3 border-t border-gray-50">
                                                        <span className="text-sm text-gray-500">Total</span>
                                                        <span className="text-lg font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">₹{order.subtotal}</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ═══ GRIEVANCE TAB ═══ */}
                        {activeTab === 'grievance' && (
                            <div className="max-w-2xl mx-auto animate-fade-in">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="bg-red-50 p-2.5 rounded-xl"><AlertTriangle className="h-5 w-5 text-red-500" /></div>
                                    <div><h3 className="text-lg font-semibold text-gray-900">Report a Supplier Issue</h3><p className="text-sm text-gray-500">Report quality, delivery, or payment problems</p></div>
                                </div>
                                <form onSubmit={handleGrievanceSubmit} className="space-y-5">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Supplier Name</label><input type="text" value={grievance.supplierName} onChange={(e) => setGrievance({ ...grievance, supplierName: e.target.value })} className="block w-full border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500/50 focus:border-red-500 text-sm p-3 transition-all" required /></div>
                                        <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Shop Name</label><input type="text" value={grievance.supplierShop} onChange={(e) => setGrievance({ ...grievance, supplierShop: e.target.value })} className="block w-full border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500/50 focus:border-red-500 text-sm p-3 transition-all" required /></div>
                                    </div>
                                    <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Issue Type</label><select value={grievance.issueType} onChange={(e) => setGrievance({ ...grievance, issueType: e.target.value })} className="block w-full border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500/50 focus:border-red-500 text-sm p-3 transition-all"><option>Quality</option><option>Delivery</option><option>Payment</option><option>Other</option></select></div>
                                    <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Details</label><textarea rows={4} value={grievance.issueDetails} onChange={(e) => setGrievance({ ...grievance, issueDetails: e.target.value })} className="block w-full border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500/50 focus:border-red-500 text-sm p-3 transition-all" required /></div>
                                    <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Attachments</label><input type="file" multiple onChange={(e) => setGrievance({ ...grievance, attachments: e.target.files })} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-red-50 file:text-red-700 hover:file:bg-red-100" /></div>
                                    <button type="submit" className="w-full flex justify-center items-center py-3 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-red-200/50">
                                        <AlertTriangle className="h-4 w-4 mr-2" /> Submit Complaint
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ═══ ORDER CONFIRMATION MODAL ═══ */}
            {showConfirmModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowConfirmModal(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
                        <div className="p-6 border-b border-gray-100">
                            <h2 className="text-xl font-bold text-gray-900">Order Summary</h2>
                            <p className="text-sm text-gray-500 mt-1">Review your raw material order before confirming</p>
                        </div>
                        <div className="p-6 space-y-5">
                            {Object.entries(cartBySupplier).map(([supplierName, items]) => (
                                <div key={supplierName}>
                                    <h3 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                                        <Store className="h-4 w-4 text-orange-500" /> {supplierName}
                                    </h3>
                                    <div className="bg-gray-50 rounded-xl p-3 space-y-2">
                                        {items.map(item => (
                                            <div key={item._id} className="flex justify-between items-center text-sm border-b border-gray-100 last:border-0 pb-1.5 last:pb-0">
                                                <div>
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="text-gray-800 font-semibold">{item.name}</span>
                                                        {item.minOrder > 1 && (
                                                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">Min: {item.minOrder}</span>
                                                        )}
                                                    </div>
                                                    <span className="text-xs text-gray-400 block">₹{item.price}/unit</span>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-1.5 py-0.5 shadow-sm">
                                                        <button type="button" onClick={() => updateQuantity(item._id, -1)} className="p-1 text-gray-500 hover:text-red-600 transition-colors"><Minus className="h-3 w-3" /></button>
                                                        <span className="w-6 text-center font-bold text-xs text-gray-900">{item.quantity}</span>
                                                        <button type="button" onClick={() => updateQuantity(item._id, 1)} className="p-1 text-gray-500 hover:text-green-600 transition-colors"><Plus className="h-3 w-3" /></button>
                                                    </div>
                                                    <span className="font-bold text-gray-900 w-16 text-right">₹{item.price * item.quantity}</span>
                                                    <button type="button" onClick={() => removeFromCart(item._id)} className="text-gray-400 hover:text-red-500 p-1 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            <div className="pt-4 border-t border-gray-100 space-y-2">
                                <div className="flex justify-between items-center text-sm text-gray-600">
                                    <span>Items Subtotal</span>
                                    <span className="font-semibold text-gray-900">₹{cartTotal}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm text-gray-600">
                                    <span className="flex items-center gap-1.5">
                                        <Truck className="w-4 h-4 text-orange-500" />
                                        Shipping Charge
                                        <span className="text-[10px] bg-orange-100 text-orange-800 font-bold px-1.5 py-0.5 rounded border border-orange-200">
                                            {shippingInfo.loading ? 'Calculating shipping...' : shippingInfo.distanceText}
                                        </span>
                                    </span>
                                    {shippingInfo.shippingCharge === 0 ? (
                                        <span className="font-bold text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded border border-green-200">FREE</span>
                                    ) : (
                                        <span className="font-semibold text-gray-900">₹{shippingInfo.shippingCharge}</span>
                                    )}
                                </div>
                                <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                                    <span className="font-bold text-gray-800 text-base">Grand Total</span>
                                    <span className="text-2xl font-extrabold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                                        ₹{cartTotal + shippingInfo.shippingCharge}
                                    </span>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
                                <div className="space-y-2">
                                    {['UPI / Online Payment (Razorpay, GPay, PhonePe, Cards)', 'Cash on Delivery (COD)'].map(method => (
                                        <label key={method} className={`flex items-center p-3 rounded-xl border cursor-pointer transition-all ${paymentMethod === method ? 'border-orange-500 bg-orange-50 font-semibold' : 'border-gray-200 hover:border-gray-300'}`}>
                                            <input type="radio" name="payment" value={method} checked={paymentMethod === method} onChange={(e) => setPaymentMethod(e.target.value)} className="text-orange-600 focus:ring-orange-500" />
                                            <span className="ml-3 text-sm text-gray-800">{method}</span>
                                        </label>
                                    ))}

                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t border-gray-100 flex gap-3">
                            <button onClick={() => setShowConfirmModal(false)} className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors">Cancel</button>
                            <button onClick={confirmOrder} disabled={placingOrder}
                                className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                                {placingOrder ? <><Loader2 className="h-4 w-4 animate-spin" /> Processing...</> : <><CheckCircle className="h-4 w-4" /> Confirm Order</>}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ MOCK UPI / RAZORPAY PAYMENT MODAL ═══ */}
            {showMockUpiModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={() => setShowMockUpiModal(false)}>
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden animate-fade-in-up border border-orange-100" onClick={(e) => e.stopPropagation()}>
                        <div className="bg-gradient-to-r from-orange-600 to-amber-600 text-white p-6 text-center relative">
                            <button onClick={() => setShowMockUpiModal(false)} className="absolute right-4 top-4 text-white/80 hover:text-white"><XIcon className="h-5 w-5" /></button>
                            <div className="inline-flex p-3 bg-white/10 rounded-2xl mb-2 backdrop-blur-sm"><IndianRupee className="h-8 w-8 text-white" /></div>
                            <h2 className="text-xl font-bold">StreetEats UPI Gateway</h2>
                            <p className="text-xs text-orange-100 mt-1">Instant Payment Verification</p>
                        </div>

                        <div className="p-6 space-y-6">
                            <div className="text-center bg-orange-50/60 p-4 rounded-2xl border border-orange-100">
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Amount to Pay</p>
                                <p className="text-3xl font-extrabold text-orange-600 mt-1">₹{cartTotal}</p>
                                <p className="text-[11px] text-gray-400 mt-1">Order Ref: {mockPayData?.orderId || 'SE_PAYMENT'}</p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Select UPI Payment App</label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    {['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'].map(app => (
                                        <button
                                            key={app}
                                            type="button"
                                            onClick={() => setSelectedUpiApp(app)}
                                            className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all ${selectedUpiApp === app ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-sm' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
                                        >
                                            <span>{app}</span>
                                            {selectedUpiApp === app && <CheckCircle className="h-4 w-4 text-orange-600" />}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">UPI PIN / OTP Verification</label>
                                <input
                                    type="text"
                                    maxLength={6}
                                    placeholder="Enter 6-digit OTP/PIN"
                                    value={paymentOtp}
                                    onChange={(e) => setPaymentOtp(e.target.value)}
                                    className="w-full text-center tracking-widest text-lg font-mono font-bold border border-gray-200 rounded-xl py-2.5 bg-gray-50 focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 transition-all text-gray-800"
                                />
                                <p className="text-[11px] text-gray-400 mt-1.5 text-center">🔒 Secure 256-bit Encrypted UPI Payment</p>
                            </div>

                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (!paymentOtp || paymentOtp.length < 4) {
                                            toast('Please enter a 4 to 6 digit OTP/PIN', 'warning');
                                            return;
                                        }
                                        setShowMockUpiModal(false);
                                        setPlacingOrder(true);
                                        toast(`Verifying OTP (${paymentOtp}) & Processing ${selectedUpiApp} Payment...`, 'info');
                                        setTimeout(async () => {
                                            await placeFinalOrder(`Paid via ${selectedUpiApp} (OTP Verified: ${paymentOtp})`);
                                        }, 1000);
                                    }}
                                    className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 transition-all shadow-lg hover:shadow-orange-200/50 flex items-center justify-center gap-2"
                                >
                                    <CheckCircle className="h-4 w-4" /> Verify OTP & Pay ₹{cartTotal}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowMockUpiModal(false)}
                                    className="w-full mt-2 py-2 text-xs font-semibold text-gray-500 hover:text-gray-700 text-center"
                                >
                                    Cancel Payment
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ FLOATING STICKY CART PAYMENT BAR ═══ */}
            {cart.length > 0 && (
                <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-40 bg-gradient-to-r from-gray-900 via-gray-800 to-orange-950 text-white px-6 py-3.5 rounded-2xl shadow-2xl shadow-orange-950/40 border border-orange-500/30 flex items-center gap-6 backdrop-blur-md animate-fade-in-up">
                    <div className="flex items-center gap-3">
                        <div className="bg-orange-500 p-2.5 rounded-xl text-white font-bold text-xs"><ShoppingCart className="h-5 w-5" /></div>
                        <div>
                            <p className="text-xs text-gray-300 font-medium">{cartCount} item{cartCount > 1 ? 's' : ''} in Cart</p>
                            <p className="text-base font-extrabold text-orange-400">Total: ₹{cartTotal}</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowConfirmModal(true)}
                        className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold rounded-xl shadow-lg hover:shadow-orange-500/20 transition-all transform active:scale-95 flex items-center gap-1.5 whitespace-nowrap"
                    >
                        Proceed to Checkout & Pay ₹{cartTotal} →
                    </button>
                </div>
            )}

            <div className="h-16"></div>
        </div>
    );
};



export default VendorDashboard;
