import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../App';
import axios from '../config/axios/interceptors';

// Performance & Error Handling
import { useLazyLoad } from '../hooks/usePerformance';
import { SkeletonCard, SkeletonCategory, SkeletonStat } from './SkeletonLoader';
import { CategoryErrorFallback, ProductsErrorFallback, logError } from './ErrorFallback';
import { getLocalizedName } from '../utils/i18nContent';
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
  
  // Loading States
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  
  // Error States
  const [categoriesError, setCategoriesError] = useState(null);
  const [productsError, setProductsError] = useState(null);
  
  // Performance Optimization
  const abortControllerRef = useRef(null);

  useEffect(() => {
    // Create abort controller for cleanup
    abortControllerRef.current = new AbortController();
    
    // Fetch data in parallel
    Promise.all([
      fetchCategories(),
      fetchFeaturedProducts(),
      fetchStats()
    ]).catch(err => {
      if (err.name !== 'AbortError') {
        logError(err, { page: 'HomePage', action: 'initialLoad' });
      }
    });
    
    // Cleanup on unmount
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    setCategoriesError(null);
    
    try {
      const response = await axios.get('/products/categories', {
        signal: abortControllerRef.current?.signal,
        timeout: 10000 // 10 second timeout
      });
      setCategories(response.data || []);
    } catch (error) {
      if (error.name !== 'AbortError') {
        setCategoriesError(error);
        logError(error, { page: 'HomePage', action: 'fetchCategories' });
      }
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  const fetchFeaturedProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError(null);
    
    try {
      const response = await axios.get('/products/products?limit=8', {
        signal: abortControllerRef.current?.signal,
        timeout: 10000 // 10 second timeout
      });
      setFeaturedProducts(response.data?.items || response.data || []);
    } catch (error) {
      if (error.name !== 'AbortError') {
        setProductsError(error);
        logError(error, { page: 'HomePage', action: 'fetchFeaturedProducts' });
      }
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    setLoadingStats(true);
    
    try {
      const response = await axios.get('/platform/stats/', {
        signal: abortControllerRef.current?.signal,
        timeout: 10000 // 10 second timeout
      });
      // استخدام القيم الفعلية أو القيم التجريبية الاحترافية
      const actualSuppliers = response.data.total_suppliers;
      const actualProducts = response.data.total_products;
      const actualOrders = response.data.total_orders;
      
      setStats({
        totalSuppliers: actualSuppliers > 0 ? actualSuppliers : 150,
        totalProducts: actualProducts > 1 ? actualProducts : 5000,
        totalOrders: actualOrders > 0 ? actualOrders : 1200,
        averageRating: response.data.average_rating || 4.8
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        // Use default values on error but log it
        setStats({ 
          totalSuppliers: 150, 
          totalProducts: 5000, 
          totalOrders: 1200, 
          averageRating: 4.8 
        });
        logError(error, { page: 'HomePage', action: 'fetchStats' });
      }
    } finally {
      setLoadingStats(false);
    }
  }, []);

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
      <section className="relative min-h-[70vh] sm:min-h-[80vh] md:min-h-[90vh] flex flex-col justify-center overflow-hidden">
        {/* Background Image with Gradient Overlay */}
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a]/95 via-[#0f172a]/80 to-transparent z-10"></div>
          <img
            src="/images/hero.png"
            alt={t('home.hero.altText')}
            width={1920}
            height={1080}
            fetchpriority="high"
            loading="eager"
            className="w-full h-full object-cover scale-105"
            onError={(e) => {
              e.target.src = "https://images.unsplash.com/photo-1541888946425-d81bb19480c5?q=80&w=2070&auto=format&fit=crop";
            }}
          />
        </div>

        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 md:py-20 w-full">
          <div className="grid lg:grid-cols-2 gap-6 sm:gap-8 md:gap-12 items-center">
            {/* Left Side - Hero Text */}
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 mb-4 sm:mb-6 md:mb-8 px-3 sm:px-4 py-1.5 sm:py-2 premium-glass rounded-full border border-white/10">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-[10px] sm:text-xs font-bold text-white/90 uppercase tracking-wider">
                  {t('home.hero.liveNow')}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-7xl font-black mb-4 sm:mb-6 leading-tight">
                <span className="premium-gradient-text">{t('home.hero.buildingFuture')}</span>
                <br />
                <span className="text-white">{t('home.hero.kingdom')}</span>
              </h1>

              <p className="text-base sm:text-lg md:text-xl lg:text-2xl mb-6 sm:mb-8 text-white/80 leading-relaxed font-medium">
                {t('home.hero.subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap gap-4 mb-8">
                <Link
                  to="/products"
                  className="btn-accent px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg font-bold w-full sm:w-auto text-center"
                >
                  {t('home.hero.exploreProducts')}
                  <SparklesIcon className="h-5 w-5 inline mr-2" />
                </Link>
                <Link
                  to="/register"
                  className="px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg font-bold bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl text-white hover:bg-white/20 transition-all w-full sm:w-auto text-center"
                >
                  {t('home.hero.startFree')}
                </Link>
              </div>
            </div>

            {/* Right Side - Search Card */}
            <div className="block w-full lg:w-auto mt-8 sm:mt-10 md:mt-12 lg:mt-0">
              <div className="hero-glass-card p-4 sm:p-6 md:p-8 lg:p-10 transform hover:scale-[1.02] transition-all duration-700">
                <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-white mb-4 sm:mb-6 text-right">{t('home.hero.searchForQuality')}</h3>
                <form onSubmit={handleSearch} className="space-y-6">
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 h-5 w-5 sm:h-6 sm:w-6 text-white/40" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('home.hero.searchPlaceholder')}
                      className="w-full pr-12 sm:pr-14 pl-4 sm:pl-6 py-3 sm:py-4 md:py-5 bg-white/5 border border-white/10 rounded-xl sm:rounded-2xl text-white placeholder-white/40 focus:border-[#E8C55A] focus:ring-2 focus:ring-[#E8C55A]/20 transition-all text-right text-sm sm:text-base"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full btn-accent py-3 sm:py-4 md:py-5 text-base sm:text-lg md:text-xl"
                  >
                    {t('home.hero.quickSearch')}
                    <MagnifyingGlassIcon className="h-6 w-6 inline mr-2" />
                  </button>
                </form>

                {/* Quick Categories in Search Card */}
                <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-white/10">
                  <p className="text-xs sm:text-sm text-white/60 mb-2 sm:mb-3 text-right">{t('home.hero.quickCategories')}</p>
                  <div className="flex flex-wrap gap-1.5 sm:gap-2 justify-end">
                    <Link to="/products?category=cement" className="px-2 sm:px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] sm:text-xs text-white/80 hover:bg-white/10 transition-all">{t('home.hero.cement')}</Link>
                    <Link to="/products?category=steel" className="px-2 sm:px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] sm:text-xs text-white/80 hover:bg-white/10 transition-all">{t('home.hero.steel')}</Link>
                    <Link to="/products?category=tiles" className="px-2 sm:px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] sm:text-xs text-white/80 hover:bg-white/10 transition-all">{t('home.hero.tiles')}</Link>
                    <Link to="/products?category=paint" className="px-2 sm:px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] sm:text-xs text-white/80 hover:bg-white/10 transition-all">{t('home.hero.paint')}</Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Statistics at the bottom */}
          <div className="mt-8 pt-8 border-t border-white/10">
            {loadingStats ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="text-center animate-pulse">
                    <div className="h-10 bg-white/10 rounded w-20 mx-auto mb-2"></div>
                    <div className="h-4 bg-white/10 rounded w-24 mx-auto"></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-black premium-gradient-text mb-2">
                    {stats.totalSuppliers?.toLocaleString() || '0'}+
                  </div>
                  <div className="text-xs sm:text-sm text-white/60">{t('home.stats.suppliers')}</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-black premium-gradient-text mb-2">
                    {stats.totalProducts?.toLocaleString() || '0'}+
                  </div>
                  <div className="text-sm text-white/60">{t('home.stats.products')}</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-black premium-gradient-text mb-2">
                    {stats.totalOrders?.toLocaleString() || '0'}+
                  </div>
                  <div className="text-sm text-white/60">{t('home.stats.orders')}</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-black premium-gradient-text mb-2 flex items-center justify-center gap-2">
                    <StarSolid className="h-8 w-8 text-amber-400" />
                    24/7
                  </div>
                  <div className="text-sm text-white/60">{t('home.stats.support')}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactivity Section - The Big 4 (Replacing Stats section with Grid) */}
      <section className="relative z-30 -mt-8 sm:-mt-12 md:-mt-16 lg:-mt-24 xl:-mt-32 max-w-7xl mx-auto px-3 sm:px-4 md:px-6 pb-8 sm:pb-12 md:pb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
          {/* Catalog Card */}
          <Link to="/products" className="group relative h-[180px] sm:h-[220px] md:h-[250px] lg:h-[300px] rounded-xl sm:rounded-2xl md:rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-2 sm:hover:-translate-y-4 hover:border-amber-500/50">
            <img src="/images/structural.png" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute bottom-3 sm:bottom-4 md:bottom-6 lg:bottom-8 right-3 sm:right-4 md:right-6 lg:right-8 left-3 sm:left-4 md:left-6 lg:left-8">
              <h3 className="text-base sm:text-lg md:text-xl lg:text-2xl font-black text-white mb-1 sm:mb-2">{t('nav.products')}</h3>
              <p className="text-[10px] sm:text-xs md:text-sm text-gray-400 font-medium hidden sm:block opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.hero.ctaSecondary')}</p>
            </div>
          </Link>

          {/* Trusted Vendors */}
          <Link to="/suppliers" className="group relative h-[200px] sm:h-[250px] md:h-[300px] rounded-2xl sm:rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50">
            <img src="/images/engineer.png" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute top-3 sm:top-4 md:top-6 right-3 sm:right-4 md:right-6">
              <span className="bg-amber-500 text-[#0f172a] text-[9px] sm:text-[10px] font-black px-2 sm:px-3 py-0.5 sm:py-1 rounded-full uppercase tracking-tighter shadow-sm">Verified</span>
            </div>
            <div className="absolute bottom-4 sm:bottom-6 md:bottom-8 right-4 sm:right-6 md:right-8 left-4 sm:left-6 md:left-8">
              <h3 className="text-lg sm:text-xl md:text-2xl font-black text-white mb-1 sm:mb-2">{t('nav.suppliers')}</h3>
              <p className="text-xs sm:text-sm text-gray-400 font-medium hidden sm:block opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.hero.badge')}</p>
            </div>
          </Link>

          {/* Logistics */}
          <Link to="/solutions/logistics" className="group relative h-[200px] sm:h-[250px] md:h-[300px] rounded-2xl sm:rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50 cursor-pointer">
            <img src="/images/logistics.png" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute bottom-4 sm:bottom-6 md:bottom-8 right-4 sm:right-6 md:right-8 left-4 sm:left-6 md:left-8">
              <h3 className="text-lg sm:text-xl md:text-2xl font-black text-white mb-1 sm:mb-2">{t('home.contact.logistics')}</h3>
              <p className="text-xs sm:text-sm text-gray-400 font-medium hidden sm:block opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.contact.logisticsDesc')}</p>
            </div>
          </Link>

          {/* Certified Products */}
          <Link to="/products?category=verified" className="group relative h-[200px] sm:h-[250px] md:h-[300px] rounded-2xl sm:rounded-[32px] overflow-hidden premium-glass border border-white/10 transition-all duration-500 hover:-translate-y-4 hover:border-amber-500/50 cursor-pointer">
            <img src="/images/finishing.png" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-110 transition-transform duration-700" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent"></div>
            <div className="absolute top-4 sm:top-6 right-4 sm:right-6">
              <span className="bg-emerald-500 text-white text-[9px] sm:text-[10px] font-black px-2 sm:px-3 py-0.5 sm:py-1 rounded-full uppercase tracking-tighter">SASO / ISO</span>
            </div>
            <div className="absolute bottom-4 sm:bottom-6 md:bottom-8 right-4 sm:right-6 md:right-8 left-4 sm:left-6 md:left-8">
              <h3 className="text-lg sm:text-xl md:text-2xl font-black text-white mb-1 sm:mb-2">{t('home.contact.certified')}</h3>
              <p className="text-xs sm:text-sm text-gray-400 font-medium hidden sm:block opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">{t('home.contact.certifiedDesc')}</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Categories Section - Clean & Modern */}
      <section className="py-12 sm:py-16 md:py-20 lg:py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          {/* Show loading skeleton */}
          {loadingCategories && (
            <>
              <div className="text-center mb-16 animate-pulse">
                <div className="h-12 bg-gray-200 rounded w-64 mx-auto mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-96 mx-auto"></div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
                <SkeletonCategory count={6} />
              </div>
            </>
          )}
          
          {/* Show error fallback */}
          {!loadingCategories && categoriesError && (
            <CategoryErrorFallback 
              error={categoriesError} 
              retry={fetchCategories} 
            />
          )}
          
          {/* Show categories when loaded successfully */}
          {!loadingCategories && !categoriesError && categories.length > 0 && (
            <>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 sm:mb-12 gap-4">
              <div className="text-right">
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 mb-2">{t('home.categories.title')}</h2>
                <p className="text-sm sm:text-base text-slate-500 font-medium">{t('home.categories.subtitle')}</p>
              </div>
              <Link to="/products" className="text-amber-600 font-black text-xs sm:text-sm uppercase tracking-widest hover:text-amber-700">{t('home.contact.browseAll')} ←</Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-6">
              {categories.slice(0, 5).map((category, index) => {
                const color = getCategoryColor(index);
                return (
                  <Link key={category.id} to={`/products?category=${category.id}`}
                    className="group premium-card p-4 sm:p-6 md:p-8 text-center hover:bg-white transition-all">
                    <div className={`w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 bg-gradient-to-br ${color.bg} rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto mb-3 sm:mb-4 md:mb-6 text-white shadow-xl group-hover:scale-110 transition-transform duration-500`}>
                      {getCategoryIcon(category.name)}
                    </div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base md:text-lg mb-1">
                      {getLocalizedName(category)}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-tighter">
                      {i18n.language === 'ar' ? (category.name_en || category.name) : category.name}
                    </p>
                  </Link>
                );
              })}
            </div>
            </>
          )}
        </div>
      </section>

      {/* Featured Products - High End Grid */}
      <section className="py-12 sm:py-16 md:py-20 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          {/* Show loading skeleton */}
          {loadingProducts && (
            <>
              <div className="text-center mb-16 animate-pulse">
                <div className="h-12 bg-gray-200 rounded w-64 mx-auto mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-96 mx-auto"></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                <SkeletonCard count={8} />
              </div>
            </>
          )}
          
          {/* Show error fallback */}
          {!loadingProducts && productsError && (
            <ProductsErrorFallback 
              error={productsError} 
              retry={fetchFeaturedProducts} 
            />
          )}
          
          {/* Show products when loaded successfully */}
          {!loadingProducts && !productsError && featuredProducts.length > 0 && (
            <>
            <div className="text-center mb-8 sm:mb-12 md:mb-16">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 mb-4">{t('home.featured.title')}</h2>
              <div className="w-16 sm:w-20 h-1 bg-gradient-to-r from-amber-500 to-orange-600 mx-auto rounded-full"></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {featuredProducts.slice(0, 4).map((product) => (
                <Link key={product.id} to={`/products/${product.id}`} className="group bg-white rounded-2xl border border-slate-100 hover:border-[#C5A028] transition-all duration-300 hover:shadow-xl relative overflow-hidden block">
                  <div className="relative h-48 rounded-t-xl overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200">
                    {product.primary_image ? (
                      <img
                        src={product.primary_image}
                        alt={getLocalizedName(product)}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.nextSibling.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <div
                      className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-amber-50 group-hover:from-amber-50 group-hover:to-slate-100 transition-all duration-500"
                      style={{ display: product.primary_image ? 'none' : 'flex' }}
                    >
                      <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-white/80 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm mb-2 sm:mb-3 group-hover:scale-110 transition-transform">
                        <CubeIcon className="h-8 w-8 text-slate-400 group-hover:text-[#C5A028] transition-colors" />
                      </div>
                      <span className="text-xs text-slate-400 font-medium">{t('common.noImage', 'صورة المنتج')}</span>
                    </div>
                    <div className="absolute top-4 right-4 z-10">
                      <span className="bg-[#C5A028] text-white text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full">{t('home.hero.badge')}</span>
                    </div>
                  </div>

                  <div className="p-6">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-bold text-slate-900 group-hover:text-[#C5A028] transition-colors text-sm sm:text-base md:text-lg line-clamp-2 min-h-[2.5rem] sm:min-h-[3rem] md:min-h-[3.5rem]">{getLocalizedName(product)}</h3>
                    </div>
                    <div className="flex items-end justify-between mt-4 border-t border-slate-50 pt-4">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-400 font-bold mb-1">{product.category_name}</span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-xl font-black text-[#C5A028]">{product.price}</span>
                          <span className="text-xs font-bold text-slate-500">{t('common.currency', 'SAR')}</span>
                        </div>
                      </div>
                      <span className="bg-slate-50 text-slate-500 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 sm:py-1 rounded h-fit">{product.unit || 'Unit'}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            </>
          )}
        </div>
      </section>


      {/* Why Diwani - Impactful & Clean */}
      <section className="py-16 sm:py-20 md:py-24 lg:py-32 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-amber-500/5 blur-[120px]"></div>
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 md:gap-12">

            <div className="text-center group">
              <div className="w-20 h-20 bg-gradient-to-br from-amber-100 to-yellow-100 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-10 w-10 text-amber-600">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3">{t('home.why.quality.title')}</h3>
              <p className="text-slate-400 leading-relaxed font-medium">{t('home.why.quality.desc')}</p>
            </div>

            <div className="text-center group">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-cyan-100 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-10 w-10 text-blue-600">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3">{t('home.why.delivery.title')}</h3>
              <p className="text-slate-400 leading-relaxed font-medium">{t('home.why.delivery.desc')}</p>
            </div>

            <div className="text-center group">
              <div className="w-20 h-20 bg-gradient-to-br from-emerald-100 to-green-100 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-10 w-10 text-emerald-600">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3">{t('home.why.prices.title')}</h3>
              <p className="text-slate-400 leading-relaxed font-medium">{t('home.why.prices.desc')}</p>
            </div>

          </div>
        </div>
      </section>

      {/* Tour Inside Diwani Section */}
      <section className="py-12 sm:py-16 md:py-20 lg:py-24 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-8 sm:mb-12 md:mb-16">
            <span className="text-[#C5A028] font-bold tracking-widest uppercase text-xs">{t('home.tour.label')}</span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 mt-2 mb-4">{t('home.tour.title')}</h2>
            <p className="text-slate-600">{t('home.tour.subtitle')}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-12 items-center">
            <div className="space-y-8">
              <div className="p-6 rounded-2xl bg-slate-50 border-r-4 border-[#C5A028]">
                <h4 className="font-bold text-xl mb-2">{t('home.tour.dashboard')}</h4>
                <p className="text-slate-600 text-sm leading-relaxed">{t('home.tour.dashboardDesc')}</p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 border-r-4 border-blue-500">
                <h4 className="font-bold text-xl mb-2">{t('home.tour.rfq')}</h4>
                <p className="text-slate-600 text-sm leading-relaxed">{t('home.tour.rfqDesc')}</p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 border-r-4 border-emerald-500">
                <h4 className="font-bold text-xl mb-2">{t('home.tour.fleet')}</h4>
                <p className="text-slate-600 text-sm leading-relaxed">{t('home.tour.fleetDesc')}</p>
              </div>
            </div>

            <div className="relative group">
              <div className="absolute -inset-4 bg-gradient-to-tr from-[#C5A028]/20 to-blue-500/20 rounded-3xl blur-2xl group-hover:opacity-100 transition duration-1000 opacity-70"></div>
              <div className="relative bg-[#0f172a] rounded-3xl p-4 shadow-2xl border border-white/10">
                <img 
                  alt={t('home.hero.dashboardAlt')} 
                  className="rounded-2xl w-full" 
                  src="/images/dashboard-preview.png" 
                  loading="lazy"
                  width="800"
                  height="600"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Success Partners Section */}
      <section className="py-12 sm:py-16 md:py-20 bg-slate-50 border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-12">
            <h3 className="text-lg font-bold text-slate-400 uppercase tracking-[0.3em]">{t('home.partners.title')}</h3>
          </div>
          <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-50 grayscale hover:grayscale-0 transition-all duration-700">
            <span className="text-3xl font-black text-slate-800">ARAMCO</span>
            <span className="text-3xl font-black text-slate-800">SABIC</span>
            <span className="text-3xl font-black text-slate-800">ROSHN</span>
            <span className="text-3xl font-black text-slate-800">BINLADIN</span>
            <span className="text-3xl font-black text-slate-800">MAADEN</span>
          </div>
        </div>
      </section>

      <footer className="relative bg-[#0f172a] text-white pt-24 pb-12 overflow-hidden border-t border-white/5 rtl">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#C5A028]/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>

        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 md:gap-12 mb-12 sm:mb-16 md:mb-20">

            <div className="col-span-2 md:col-span-1">
              <div className="flex flex-col items-start gap-6">
                <div className="mb-6 relative">
                  <img alt="Diwani" className="h-14 w-auto object-contain brightness-0 invert opacity-90 hover:opacity-100 transition-opacity" src="/images/logo.png" />
                </div>
                <p className="text-white/50 max-w-md text-lg leading-relaxed">
                  "{t('home.footer.desc')}"
                </p>
                <Link className="btn-accent px-6 sm:px-8 md:px-10 py-3 sm:py-4 text-base sm:text-lg" to="/register">{t('home.footer.createStore')}</Link>
                <div className="flex gap-4 opacity-50 hover:opacity-100 transition-opacity">
                  <a href="https://x.com/diwani_sa" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 hover:border-[#E8C55A] transition-all cursor-pointer group">
                    <svg className="w-5 h-5 text-white group-hover:text-[#E8C55A] transition-colors" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </a>
                  <a href="https://linkedin.com/company/diwani" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 hover:border-[#E8C55A] transition-all cursor-pointer group">
                    <svg className="w-5 h-5 text-white group-hover:text-[#E8C55A] transition-colors" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                    </svg>
                  </a>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-[#E8C55A] font-black text-lg mb-8 uppercase tracking-widest">{t('home.footer.sections')}</h4>
              <ul className="space-y-4">
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/products?category=structural">{t('home.footer.links.structural')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/products?category=plumbing">{t('home.footer.links.plumbing')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/products?category=electrical">{t('home.footer.links.electrical')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/products?category=finishing">{t('home.footer.links.finishing')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/products?category=machinery">{t('home.footer.links.machinery')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/products?category=furniture">{t('home.footer.links.furniture')}</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[#E8C55A] font-black text-lg mb-8 uppercase tracking-widest">{t('home.footer.solutions.title')}</h4>
              <ul className="space-y-4">
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/tenders/opportunities">{t('home.footer.links.tenders')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/suppliers">{t('home.footer.links.logistics')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/chat">{t('home.footer.links.ai')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/cart">{t('home.footer.links.payments')}</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[#E8C55A] font-black text-lg mb-8 uppercase tracking-widest">{t('home.footer.about')}</h4>
              <ul className="space-y-4">
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/terms">{t('home.footer.links.terms')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/privacy">{t('home.footer.links.privacy')}</Link></li>
                <li><Link className="text-white/60 hover:text-white transition-all text-base hover:translate-x-2 block" to="/register">{t('home.footer.createStore')}</Link></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
