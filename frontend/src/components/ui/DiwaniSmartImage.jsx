import React, { useState, useEffect } from 'react';
import {
                                        CubeIcon,
                                        WrenchScrewdriverIcon,
                                        BeakerIcon,
                                        TruckIcon,
                                        HomeModernIcon,
                                        BoltIcon,
                                        BuildingStorefrontIcon
} from '@heroicons/react/24/outline'; // Using generic Heroicons

/**
 * DiwaniSmartImage
 * ================
 * A smart image component that handles:
 * 1. Loading state with skeleton
 * 2. Error state with category-specific fallback icons
 * 3. Stylish placeholder backgrounds
 * 
 * @param {string} src - Image URL
 * @param {string} alt - Alt text
 * @param {string} category - Product category (for fallback icon)
 * @param {string} className - CSS classes
 */
const DiwaniSmartImage = ({ src, alt, category, className }) => {
                                        const [status, setStatus] = useState('loading'); // loading, loaded, error

                                        useEffect(() => {
                                                                                if (!src) {
                                                                                                                        setStatus('error');
                                                                                                                        return;
                                                                                }

                                                                                // Reset status when src changes
                                                                                setStatus('loading');

                                                                                const img = new Image();
                                                                                img.src = src;
                                                                                img.onload = () => setStatus('loaded');
                                                                                img.onerror = () => setStatus('error');

                                                                                return () => {
                                                                                                                        img.onload = null;
                                                                                                                        img.onerror = null;
                                                                                };
                                        }, [src]);

                                        // Determine fallback icon based on category
                                        const getCategoryIcon = (cat) => {
                                                                                const lowerCat = (cat || '').toLowerCase();

                                                                                if (lowerCat.includes('cement') || lowerCat.includes('concrete') || lowerCat.includes('اسمنت') || lowerCat.includes('خرسانة')) return HomeModernIcon;
                                                                                if (lowerCat.includes('steel') || lowerCat.includes('iron') || lowerCat.includes('حديد')) return WrenchScrewdriverIcon;
                                                                                if (lowerCat.includes('paint') || lowerCat.includes('chemical') || lowerCat.includes('دهانات')) return BeakerIcon;
                                                                                if (lowerCat.includes('electric') || lowerCat.includes('lighting') || lowerCat.includes('كهرباء')) return BoltIcon;
                                                                                if (lowerCat.includes('transport') || lowerCat.includes('heavy') || lowerCat.includes('نقل')) return TruckIcon;

                                                                                return CubeIcon; // Default
                                        };

                                        const Icon = getCategoryIcon(category);

                                        // Background gradients based on category hash to give variety
                                        const getGradient = (cat) => {
                                                                                const variants = [
                                                                                                                        'from-blue-50 to-blue-100 text-blue-400',
                                                                                                                        'from-emerald-50 to-emerald-100 text-emerald-400',
                                                                                                                        'from-amber-50 to-amber-100 text-amber-400',
                                                                                                                        'from-purple-50 to-purple-100 text-purple-400',
                                                                                                                        'from-slate-50 to-slate-100 text-slate-400',
                                                                                ];
                                                                                const index = (cat || '').length % variants.length;
                                                                                return variants[index];
                                        };

                                        const gradientClass = getGradient(category);

                                        return (
                                                                                <div className={`relative overflow-hidden ${className}`}>
                                                                                                                        {/* 1. Loading Skeleton */}
                                                                                                                        {status === 'loading' && (
                                                                                                                                                                <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center z-10">
                                                                                                                                                                                                        <BuildingStorefrontIcon className="h-1/3 w-1/3 text-gray-300 opacity-50" />
                                                                                                                                                                </div>
                                                                                                                        )}

                                                                                                                        {/* 2. Actual Image */}
                                                                                                                        {status === 'loaded' && (
                                                                                                                                                                <img
                                                                                                                                                                                                        src={src}
                                                                                                                                                                                                        alt={alt}
                                                                                                                                                                                                        className={`w-full h-full object-cover transition-opacity duration-300 ${status === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
                                                                                                                                                                />
                                                                                                                        )}

                                                                                                                        {/* 3. Fallback with Category Icon */}
                                                                                                                        {status === 'error' && (
                                                                                                                                                                <div className={`absolute inset-0 bg-gradient-to-br ${gradientClass} flex flex-col items-center justify-center p-4`}>
                                                                                                                                                                                                        <Icon className="h-1/3 w-1/3 mb-2 opacity-80" />
                                                                                                                                                                                                        <span className="text-xs font-medium opacity-70 text-center px-2 line-clamp-1">{category || 'Diwani Product'}</span>
                                                                                                                                                                </div>
                                                                                                                        )}
                                                                                </div>
                                        );
};

export default DiwaniSmartImage;
