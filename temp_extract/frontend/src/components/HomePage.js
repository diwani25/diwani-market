import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../App';
import axios from '../config/axios/interceptors';
import {
  BuildingOffice2Icon,
  TruckIcon,
  StarIcon,
  UserGroupIcon,
  ShoppingCartIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  PhoneIcon,
  EnvelopeIcon,
  ShieldCheckIcon,
  CubeIcon,
  WrenchScrewdriverIcon,
  PaintBrushIcon,
  BoltIcon,
  HomeModernIcon,
  SparklesIcon
} from '@heroicons/react/24/outline';
import {
  BuildingOffice2Icon as BuildingOffice2Solid,
  StarIcon as StarSolid
} from '@heroicons/react/24/solid';

const HomePage = () => {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [stats, setStats] = useState({});
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchCategories();
    fetchFeaturedProducts();
    fetchStats();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await axios.get('/products/categories');
      setCategories(response.data || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchFeaturedProducts = async () => {
    try {
      const response = await axios.get('/products/products?limit=8');
      setFeaturedProducts(response.data?.items || response.data || []);
    } catch (error) {
      console.error('Error fetching featured products:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get('/platform/stats/');
      setStats({
        totalSuppliers: response.data.total_suppliers || 0,
        totalProducts: response.data.total_products || 0,
        totalOrders: response.data.total_orders || 0,
        averageRating: response.data.average_rating || 4.8
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
      setStats({ totalSuppliers: 0, totalProducts: 0, totalOrders: 0, averageRating: 0 });
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  // أيقونات الفئات الاحترافية
  const getCategoryIcon = (categoryName) => {
    const name = categoryName?.toLowerCase() || '';
    if (name.includes('صح') || name.includes('plumb')) return <WrenchScrewdriverIcon className="h-8 w-8" />;
    if (name.includes('كهرب') || name.includes('electric')) return <BoltIcon className="h-8 w-8" />;
    if (name.includes('دهان') || name.includes('paint')) return <PaintBrushIcon className="h-8 w-8" />;
    if (name.includes('سيراميك') || name.includes('floor') || name.includes('أرض')) return <SparklesIcon className="h-8 w-8" />;
    if (name.includes('بناء') || name.includes('build')) return <CubeIcon className="h-8 w-8" />;
    return <HomeModernIcon className="h-8 w-8" />;
  };

  // ألوان الفئات
  const getCategoryColor = (index) => {
    const colors = [
      { bg: 'from-blue-500 to-indigo-600', light: 'from-blue-50 to-indigo-50' },
      { bg: 'from-emerald-500 to-teal-600', light: 'from-emerald-50 to-teal-50' },
      { bg: 'from-amber-500 to-orange-600', light: 'from-amber-50 to-orange-50' },
      { bg: 'from-rose-500 to-pink-600', light: 'from-rose-50 to-pink-50' },
      { bg: 'from-violet-500 to-purple-600', light: 'from-violet-50 to-purple-50' },
    ];
    return colors[index % colors.length];
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section - Cinematic & Professional */}
      <section className="relative min-h-[90vh] flex flex-col items-center justify-center text-white overflow-hidden bg-slate-900">
        {/* Cinematic Backdrop */}
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/60 via-slate-900/40 to-slate-900 z-10"></div>
          <img
            src="https://images.unsplash.com/photo-1541888946425-d81bb19480c5?q=80&w=2070&auto=format&fit=crop"
            alt="Construction Site"
            className="w-full h-full object-cover scale-110 animate-[pulse_10s_infinite]"
          />
        </div>

        <div className="relative z-20 max-w-7xl mx-auto px-4 text-center mt-20">
          {/* Badge */}
          <div className="inline-flex items-center gap-3 mb-10 px-6 py-3 premium-glass rounded-full border border-white/10 animate-fade-in-up">
            <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-orange-600 rounded-lg flex items-center justify-center">
              <BuildingOffice2Solid className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-bold tracking-wide text-white/90">{t('home.hero.badge')}</span>
          </div>

          <h1 className="text-5xl md:text-8xl font-black mb-6 leading-[1.1] animate-fade-in-up">
            <span className="premium-gradient-text uppercase">{t('home.hero.title')}</span>
            <br />
            <span className="text-white">{t('home.hero.titleSecondary')}</span>
          </h1>

          <p className="text-xl md:text-2xl mb-12 text-gray-300 max-w-3xl mx-auto leading-relaxed font-medium opacity-90 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            {t('home.hero.subtitle')}
          </p>

          {/* Expanded Search Bar - High End */}
          <div className="max-w-4xl mx-auto mb-16 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            <form onSubmit={handleSearch} className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-amber-500 to-orange-600 rounded-[32px] blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center bg-white/10 backdrop-blur-2xl border border-white/20 rounded-[28px] p-2 pr-6 overflow-hidden">
                <MagnifyingGlassIcon className="h-6 w-6 text-gray-400 mr-2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('home.hero.searchPlaceholder')}
                  className="w-full bg-transparent border-none focus:ring-0 text-white placeholder-gray-400 py-4 text-lg font-medium"
                />
                <button
                  type="submit"
                  className="bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-black px-10 py-4 rounded-2xl hover:shadow-[0_0_30px_rgba(245,158,11,0.4)] transition-all flex items-center gap-2 group/btn"
                >
                  {t('home.hero.searchButton')}
                  <SparklesIcon className="h-5 w-5 group-hover/btn:rotate-12 transition-transform" />
                </button>
              </div>
            </form>
          </div>

          {/* Quick Stats Overlay */}
          <div className="flex flex-wrap justify-center gap-4 md:gap-10 mb-16 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
            <div className="flex flex-col">
              <span className="text-3xl font-black text-amber-500">{stats.totalSuppliers || '150'}+</span>
              <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">{t('home.stats.suppliers')}</span>
            </div>
            <div className="h-10 w-[1px] bg-white/10 self-center hidden md:block"></div>
            <div className="flex flex-col">
              <span className="text-3xl font-black text-white">{stats.totalProducts || '2000'}+</span>
              <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">{t('home.stats.products')}</span>
            </div>
            <div className="h-10 w-[1px] bg-white/10 self-center hidden md:block"></div>
            <div className="flex flex-col">
              <span className="text-3xl font-black text-white">24/7</span>
              <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">{t('home.contact.support247')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactivity Section - The Big 4 (Replacing Stats section with Grid) */}
      <section className="relative z-30 -mt-32 max-w-7xl mx-auto px-4 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Catalog Card */}
          <Link to="/products" className="group relative h-[300px] rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50">
            <img src="https://images.unsplash.com/photo-1581094794329-c8112a89af12?q=80&w=2070" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute bottom-8 right-8 left-8">
              <h3 className="text-2xl font-black text-white mb-2">{t('nav.products')}</h3>
              <p className="text-sm text-gray-400 font-medium opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.hero.ctaSecondary')}</p>
            </div>
          </Link>

          {/* Trusted Vendors */}
          <Link to="/suppliers" className="group relative h-[300px] rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50">
            <img src="https://images.unsplash.com/photo-1541888946425-d81bb19480c5?q=80&w=2070" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute top-6 right-6">
              <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter">Verified</span>
            </div>
            <div className="absolute bottom-8 right-8 left-8">
              <h3 className="text-2xl font-black text-white mb-2">{t('nav.suppliers')}</h3>
              <p className="text-sm text-gray-400 font-medium opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.hero.badge')}</p>
            </div>
          </Link>

          {/* Logistics */}
          <div className="group relative h-[300px] rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50 cursor-pointer">
            <img src="https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?q=80&w=2040" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute bottom-8 right-8 left-8">
              <h3 className="text-2xl font-black text-white mb-2">{t('home.contact.logistics')}</h3>
              <p className="text-sm text-gray-400 font-medium opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.contact.logisticsDesc')}</p>
            </div>
          </div>

          {/* Certified Products */}
          <div className="group relative h-[300px] rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50 cursor-pointer">
            <img src="https://images.unsplash.com/photo-1531834350005-c138ce3b9d88?q=80&w=1974" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute top-6 right-6">
              <span className="bg-emerald-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter">SASO / ISO</span>
            </div>
            <div className="absolute bottom-8 right-8 left-8">
              <h3 className="text-2xl font-black text-white mb-2">{t('home.contact.certified')}</h3>
              <p className="text-sm text-gray-400 font-medium opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.contact.certifiedDesc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section - Clean & Modern */}
      {categories.length > 0 && (
        <section className="py-24 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex justify-between items-end mb-12">
              <div className="text-right">
                <h2 className="text-4xl font-black text-slate-900 mb-2">{t('home.categories.title')}</h2>
                <p className="text-slate-500 font-medium">{t('home.categories.subtitle')}</p>
              </div>
              <Link to="/products" className="text-amber-600 font-black text-sm uppercase tracking-widest hover:text-amber-700">{t('home.contact.browseAll')} ←</Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
              {categories.slice(0, 5).map((category, index) => {
                const color = getCategoryColor(index);
                return (
                  <Link key={category.id} to={`/products?category=${category.id}`}
                    className="group premium-card p-8 text-center hover:bg-white transition-all">
                    <div className={`w-20 h-20 bg-gradient-to-br ${color.bg} rounded-3xl flex items-center justify-center mx-auto mb-6 text-white shadow-xl group-hover:scale-110 transition-transform duration-500`}>
                      {getCategoryIcon(category.name)}
                    </div>
                    <h3 className="font-black text-slate-900 text-lg mb-1">{category.name}</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-tighter">{category.name_en || 'Supply'}</p>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Featured Products - High End Grid */}
      {featuredProducts.length > 0 && (
        <section className="py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-black text-slate-900 mb-4">{t('home.featured.title')}</h2>
              <div className="w-20 h-1 bg-gradient-to-r from-amber-500 to-orange-600 mx-auto rounded-full"></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {featuredProducts.slice(0, 4).map((product) => (
                <Link key={product.id} to={`/products/${product.id}`}
                  className="group premium-card block">
                  <div className="aspect-square bg-slate-50 relative overflow-hidden p-8">
                    {product.images?.[0]?.image ? (
                      <img src={product.images[0].image} alt={product.name} className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-700" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-20">
                        <CubeIcon className="h-24 w-24 text-slate-400" />
                      </div>
                    )}

                    {/* Realistic Badges */}
                    <div className="absolute top-4 right-4 flex flex-col gap-2">
                      <span className="bg-white px-3 py-1.5 rounded-xl shadow-sm border border-slate-100 text-[10px] font-black text-emerald-600 flex items-center gap-1">
                        <ShieldCheckIcon className="h-3 w-3" /> VERIFIED
                      </span>
                      {product.price > 1000 && (
                        <span className="bg-amber-500 px-3 py-1.5 rounded-xl shadow-sm text-white text-[10px] font-black flex items-center gap-1">
                          <SparklesIcon className="h-3 w-3" /> PREMIUM
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-8">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-black text-slate-900 group-hover:text-amber-600 transition-colors text-lg h-14 overflow-hidden">{product.name}</h3>
                    </div>
                    <div className="flex items-end justify-between mt-4">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-400 font-bold">{t('home.contact.estimatedPrice')}</span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black text-slate-900">{product.price}</span>
                          <span className="text-xs font-bold text-slate-500">ر.س</span>
                        </div>
                      </div>
                      <span className="bg-slate-100 text-slate-600 text-[10px] font-black px-3 py-1.5 rounded-lg uppercase">/{product.unit || t('home.contact.unit')}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}


      {/* Why Diwani - Impactful & Clean */}
      <section className="py-32 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-amber-500/5 blur-[120px]"></div>
        <div className="max-w-7xl mx-auto px-4 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="group">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-8 border border-white/10 group-hover:border-amber-500/50 transition-colors">
                <ShieldCheckIcon className="h-8 w-8 text-amber-500" />
              </div>
              <h3 className="text-2xl font-black mb-4">{t('home.why.quality.title')}</h3>
              <p className="text-slate-400 leading-relaxed font-medium">{t('home.why.quality.desc')}</p>
            </div>
            <div className="group">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-8 border border-white/10 group-hover:border-amber-500/50 transition-colors">
                <TruckIcon className="h-8 w-8 text-orange-500" />
              </div>
              <h3 className="text-2xl font-black mb-4">{t('home.why.delivery.title')}</h3>
              <p className="text-slate-400 leading-relaxed font-medium">{t('home.why.delivery.desc')}</p>
            </div>
            <div className="group">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-8 border border-white/10 group-hover:border-amber-500/50 transition-colors">
                <BuildingOffice2Icon className="h-8 w-8 text-emerald-500" />
              </div>
              <h3 className="text-2xl font-black mb-4">{t('home.why.prices.title')}</h3>
              <p className="text-slate-400 leading-relaxed font-medium">{t('home.why.prices.desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer Contact - Minimal & Professional */}
      <section className="py-24 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="flex gap-6">
            <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center shrink-0">
              <PhoneIcon className="h-6 w-6 text-amber-600" />
            </div>
            <div>
              <h4 className="font-black text-slate-900 mb-1">{t('home.contact.phone')}</h4>
              <p className="text-slate-500 font-bold" dir="ltr">920 000 000</p>
            </div>
          </div>
          <div className="flex gap-6">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center shrink-0">
              <EnvelopeIcon className="h-6 w-6 text-emerald-600" />
            </div>
            <div>
              <h4 className="font-black text-slate-900 mb-1">{t('home.contact.email')}</h4>
              <p className="text-slate-500 font-bold">support@diwani.sa</p>
            </div>
          </div>
          <div className="flex gap-6">
            <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center shrink-0">
              <MapPinIcon className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <h4 className="font-black text-slate-900 mb-1">{t('home.contact.address')}</h4>
              <p className="text-slate-500 font-bold">{t('home.contact.addressValue')}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
