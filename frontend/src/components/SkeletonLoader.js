import React from 'react';

// Skeleton Loader Component for better UX during loading
export const SkeletonCard = ({ count = 1, className = '' }) => {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div
          key={i}
          className={`animate-pulse bg-white rounded-xl p-6 shadow-lg ${className}`}
        >
          <div className="h-48 bg-gray-200 rounded-lg mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
        </div>
      ))}
    </>
  );
};

export const SkeletonCategory = ({ count = 1 }) => {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div
          key={i}
          className="animate-pulse bg-white rounded-xl p-8 shadow-lg"
        >
          <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto mb-2"></div>
          <div className="h-3 bg-gray-200 rounded w-1/2 mx-auto"></div>
        </div>
      ))}
    </>
  );
};

export const SkeletonHero = () => {
  return (
    <div className="animate-pulse bg-gradient-to-br from-amber-50 to-emerald-50 rounded-3xl p-12">
      <div className="grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="h-12 bg-gray-200 rounded w-3/4 mb-4"></div>
          <div className="h-6 bg-gray-200 rounded w-full mb-2"></div>
          <div className="h-6 bg-gray-200 rounded w-5/6 mb-8"></div>
          <div className="flex gap-4">
            <div className="h-12 bg-gray-300 rounded-xl w-32"></div>
            <div className="h-12 bg-gray-200 rounded-xl w-32"></div>
          </div>
        </div>
        <div className="h-96 bg-gray-200 rounded-2xl"></div>
      </div>
    </div>
  );
};

export const SkeletonStat = ({ count = 4 }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
      {[...Array(count)].map((_, i) => (
        <div
          key={i}
          className="animate-pulse bg-white rounded-xl p-6 shadow-lg"
        >
          <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
        </div>
      ))}
    </div>
  );
};

export default {
  SkeletonCard,
  SkeletonCategory,
  SkeletonHero,
  SkeletonStat,
};