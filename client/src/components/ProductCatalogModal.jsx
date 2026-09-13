import { useState, useEffect } from 'react';
import { Search, X, Check, Package, Tag } from 'lucide-react';
import { apiFetch } from '../services/api';

const ProductCatalogModal = ({ isOpen, onClose, onSelectProduct }) => {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            fetchCategories();
            fetchProducts();
        }
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) {
            fetchProducts();
        }
    }, [search, selectedCategory]);

    const fetchCategories = async () => {
        try {
            const res = await apiFetch('/api/catalog/categories');
            if (res.ok) {
                const data = await res.json();
                setCategories(data.categories || []);
            }
        } catch (e) {
            console.error('Failed to fetch categories:', e);
        }
    };

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (search) queryParams.append('search', search);
            if (selectedCategory) queryParams.append('category', selectedCategory);

            const res = await apiFetch(`/api/catalog/products?${queryParams.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setProducts(data.products || []);
            }
        } catch (e) {
            console.error('Failed to fetch catalog products:', e);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-gray-100">
                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-orange-50 to-amber-50">
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <Package className="h-6 w-6 text-orange-600" />
                            Standardized Product Catalog
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">Select a canonical master product to ensure standard naming & search indexing.</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/80 rounded-full transition-colors">
                        <X className="h-5 w-5 text-gray-500" />
                    </button>
                </div>

                {/* Filters */}
                <div className="p-4 bg-gray-50 border-b border-gray-100 flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-grow">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search catalog products (e.g. Tomatoes, Oil)..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                    </div>
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    >
                        <option value="">All Categories</option>
                        {categories.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </div>

                {/* Product List */}
                <div className="p-4 flex-grow overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {loading ? (
                        <div className="col-span-full py-12 text-center text-gray-400">Loading catalog items...</div>
                    ) : products.length === 0 ? (
                        <div className="col-span-full py-12 text-center text-gray-400">No matching master products found.</div>
                    ) : (
                        products.map((prod) => (
                            <div
                                key={prod._id}
                                onClick={() => {
                                    onSelectProduct(prod);
                                    onClose();
                                }}
                                className="p-4 border border-gray-200 rounded-xl hover:border-orange-500 hover:shadow-md transition-all cursor-pointer bg-white flex gap-4 items-center group"
                            >
                                {prod.imageUrl ? (
                                    <img src={prod.imageUrl} alt={prod.name} className="w-16 h-16 object-cover rounded-lg flex-shrink-0" />
                                ) : (
                                    <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center font-bold flex-shrink-0">
                                        {prod.name[0]}
                                    </div>
                                )}
                                <div className="flex-grow min-w-0">
                                    <h4 className="font-semibold text-gray-900 truncate group-hover:text-orange-600 transition-colors">{prod.name}</h4>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="inline-flex items-center text-xs px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 font-medium border border-orange-100">
                                            <Tag className="h-3 w-3 mr-1" />
                                            {prod.category}
                                        </span>
                                        <span className="text-xs text-gray-400">({prod.unit})</span>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1 line-clamp-1">{prod.description}</p>
                                </div>
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="p-2 bg-orange-500 text-white rounded-full inline-block">
                                        <Check className="h-4 w-4" />
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductCatalogModal;
