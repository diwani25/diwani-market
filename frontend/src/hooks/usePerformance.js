import { useEffect, useRef, useState, useCallback, useMemo } from 'react';

/**
 * Hook for lazy loading images
 */
export const useLazyLoad = (options = {}) => {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          observer.disconnect();
        }
      },
      {
        threshold: options.threshold || 0.1,
        rootMargin: options.rootMargin || '100px',
      }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (observer) {
        observer.disconnect();
      }
    };
  }, [options.threshold, options.rootMargin]);

  return [ref, isIntersecting];
};

/**
 * Hook for API calls with abort controller
 */
export const useApiCall = () => {
  const abortControllerRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const makeRequest = useCallback(async (requestFn, options = {}) => {
    // Abort previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller
    abortControllerRef.current = new AbortController();
    
    setLoading(true);
    setError(null);

    try {
      const response = await requestFn({
        signal: abortControllerRef.current.signal,
        timeout: options.timeout || 10000, // 10 seconds default
      });
      
      setLoading(false);
      return response;
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'An error occurred');
        setLoading(false);
        
        // Retry logic
        if (options.retry && options.retryCount > 0) {
          setTimeout(() => {
            makeRequest(requestFn, {
              ...options,
              retryCount: options.retryCount - 1,
            });
          }, options.retryDelay || 1000);
        }
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return { makeRequest, loading, error };
};

/**
 * Hook for performance monitoring
 */
export const usePerformanceMonitor = (componentName) => {
  const renderCount = useRef(0);
  const renderStartTime = useRef(null);

  useEffect(() => {
    renderCount.current += 1;
    const renderTime = performance.now() - (renderStartTime.current || performance.now());
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Performance] ${componentName} - Render #${renderCount.current}: ${renderTime.toFixed(2)}ms`);
    }

    // Send to analytics if needed
    if (window.gtag) {
      window.gtag('event', 'timing_complete', {
        name: componentName,
        value: Math.round(renderTime),
        event_category: 'Component Performance',
      });
    }

    renderStartTime.current = performance.now();
  });

  // Monitor First Contentful Paint
  useEffect(() => {
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'first-contentful-paint') {
            console.log(`[Performance] FCP: ${entry.startTime.toFixed(2)}ms`);
            
            // Send to analytics
            if (window.gtag) {
              window.gtag('event', 'timing_complete', {
                name: 'FCP',
                value: Math.round(entry.startTime),
                event_category: 'Web Vitals',
              });
            }
          }
        }
      });

      observer.observe({ entryTypes: ['paint'] });

      return () => observer.disconnect();
    }
  }, []);
};

/**
 * Hook for viewport detection
 */
export const useViewport = () => {
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
    isMobile: typeof window !== 'undefined' ? window.innerWidth < 768 : false,
    isTablet: typeof window !== 'undefined' ? window.innerWidth >= 768 && window.innerWidth < 1024 : false,
    isDesktop: typeof window !== 'undefined' ? window.innerWidth >= 1024 : false,
  });

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      setViewport({
        width,
        height,
        isMobile: width < 768,
        isTablet: width >= 768 && width < 1024,
        isDesktop: width >= 1024,
      });
    };

    // Debounce resize events
    let timeoutId;
    const debouncedResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleResize, 150);
    };

    window.addEventListener('resize', debouncedResize);
    return () => {
      window.removeEventListener('resize', debouncedResize);
      clearTimeout(timeoutId);
    };
  }, []);

  return viewport;
};

/**
 * Hook for prefetching data
 */
export const usePrefetch = () => {
  const cache = useRef(new Map());

  const prefetch = useCallback(async (key, fetchFn) => {
    if (cache.current.has(key)) {
      return cache.current.get(key);
    }

    try {
      const data = await fetchFn();
      cache.current.set(key, data);
      
      // Clear cache after 5 minutes
      setTimeout(() => {
        cache.current.delete(key);
      }, 5 * 60 * 1000);
      
      return data;
    } catch (error) {
      console.error(`Prefetch failed for ${key}:`, error);
      throw error;
    }
  }, []);

  const getCached = useCallback((key) => {
    return cache.current.get(key);
  }, []);

  const clearCache = useCallback((key) => {
    if (key) {
      cache.current.delete(key);
    } else {
      cache.current.clear();
    }
  }, []);

  return { prefetch, getCached, clearCache };
};

/**
 * Hook for optimized icons (memoized)
 */
export const useOptimizedIcons = () => {
  const getCategoryIcon = useMemo(() => {
    const iconMap = {
      'structural': 'BuildingOffice2Icon',
      'electrical': 'BoltIcon',
      'plumbing': 'WrenchIcon',
      'finishing': 'PaintBrushIcon',
      'furniture': 'HomeModernIcon',
      'logistics': 'TruckIcon',
    };
    
    return (category) => iconMap[category] || 'CubeIcon';
  }, []);

  const getCategoryColor = useMemo(() => {
    const colorMap = {
      'structural': 'from-blue-500 to-indigo-600',
      'electrical': 'from-yellow-500 to-amber-600',
      'plumbing': 'from-cyan-500 to-blue-600',
      'finishing': 'from-purple-500 to-pink-600',
      'furniture': 'from-green-500 to-emerald-600',
      'logistics': 'from-gray-500 to-slate-600',
    };
    
    return (category) => colorMap[category] || 'from-gray-500 to-gray-600';
  }, []);

  return { getCategoryIcon, getCategoryColor };
};

export default {
  useLazyLoad,
  useApiCall,
  usePerformanceMonitor,
  useViewport,
  usePrefetch,
  useOptimizedIcons,
};