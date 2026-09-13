import { useState, useEffect } from 'react';
import { Sparkles, Star, TrendingUp, ShoppingBag, ShieldCheck, Tag } from 'lucide-react';
import { apiFetch } from '../services/api';

const RecommendationWidget = ({ type = 'suggested', itemId, vendorPhone, onAddToCart, onViewSupplier }) => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchRecommendations();
    }, [type, itemId, vendorPhone]);

    const fetchRecommendations = async () => {
        setLoading(true);
        try {
            let endpoint = '/api/recommendations/suggested-products';
            if (type === 'frequently-bought' && itemId) {
                endpoint = `/api/recommendations/frequently-bought-together?itemId=${itemId}`;
            } else if (type === 'top-suppliers') {
                endpoint = '/api/recommendations/top-suppliers';
            } else if (type === 'suggested' && vendorPhone) {
                endpoint = `/api/recommendations/suggested-products?vendorPhone=${vendorPhone}`;
            }

            const res = await apiFetch(endpoint);
            if (res.ok) {
                const resData = await res.json();
                setData(resData.items || resData.suppliers || []);
            }
        } catch (err) {
            console.error('Failed to load recommendations:', err);
        } finally {
            setLoading(false);
        }
    };

    if (loading || data.length === 0) return null;

    return (
        <div className="my-6 bg-gradient-to-r from-orange-50/80 via-amber-50/50 to-amber-50/80 p-5 rounded-2xl border border-orange-100/80 shadow-sm animate-fade-in">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-xl shadow-sm">
                        <Sparkles className="h-4 w-4" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900 text-sm">
                            {type === 'frequently-bought' && 'Frequently Bought Together'}
                            {type === 'top-suppliers' && 'Top Performing Suppliers'}
                            {type === 'suggested' && 'Recommended Raw Materials for You'}
                        </h3>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {type === 'top-suppliers' ? (
                    data.slice(0, 3).map((sup) => (
                        <div key={sup._id} className="p-3 bg-white rounded-xl border border-orange-100 hover:shadow-md transition-all flex items-center justify-between">
                            <div>
                                <h4 className="font-bold text-gray-900 text-xs truncate">{sup.shopname}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                        <ShieldCheck className="h-3 w-3" /> {sup.trustScore}% Trust
                                    </span>
                                    <span className="text-[10px] text-gray-400">{sup.completedOrders || 0} orders</span>
                                </div>
                            </div>
                            {onViewSupplier && (
                                <button
                                    onClick={() => onViewSupplier(sup)}
                                    className="px-2.5 py-1 text-xs font-semibold bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
                                >
                                    View
                                </button>
                            )}
                        </div>
                    ))
                ) : (
                    data.slice(0, 3).map((item) => (
                        <div key={item._id} className="p-3 bg-white rounded-xl border border-orange-100 hover:shadow-md transition-all flex items-center justify-between">
                            <div className="min-w-0 pr-2">
                                <h4 className="font-bold text-gray-900 text-xs truncate">{item.name || item.itemname}</h4>
                                <p className="text-xs text-orange-600 font-semibold mt-0.5">₹{item.price || item.itemcost}</p>
                            </div>
                            {onAddToCart && (
                                <button
                                    onClick={() => onAddToCart(item)}
                                    className="px-2.5 py-1 text-xs font-semibold bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-lg hover:from-orange-600 hover:to-amber-600 shadow-sm transition-all flex-shrink-0"
                                >
                                    + Add
                                </button>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default RecommendationWidget;
