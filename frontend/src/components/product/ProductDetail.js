import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  StarIcon,
  ShoppingCartIcon,
  ChatBubbleLeftRightIcon,
  BuildingStorefrontIcon,
  MapPinIcon,
  TruckIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/outline';
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid';
import { getLocalizedName, getLocalizedDescription } from '../../utils/i18nContent';
import DiwaniSmartImage from '../ui/DiwaniSmartImage';

const ProductDetail = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [product, setProduct] = useState(null);
  const [supplier, setSupplier] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    fetchProductDetail();
  }, [id]);

  const fetchProductDetail = async () => {
    try {
      const productResponse = await axios.get(`/products/products/${id}`);
      setProduct(productResponse.data);

      // Fetch reviews
      try {
        const reviewsResponse = await axios.get(`/products/products/${id}/reviews`);
        setReviews(reviewsResponse.data || []);
      } catch {
        // Reviews endpoint may not exist, ignore error
        setReviews([]);
      }

      // Fetch store/vendor info
      if (productResponse.data.vendor_id) {
        try {
          const storeResponse = await axios.get(`/stores/stores/${productResponse.data.vendor_id}`);
          setSupplier(storeResponse.data);
        } catch {
          // Store endpoint may fail, ignore
        }
      }
    } catch (error) {
      console.error('Error fetching product detail:', error);
      toast.error(t('toast.error'), t('products.errorLoadingProduct'));
    } finally {
      setLoading(false);
    }
  };

  const addToCart = async () => {
    if (!isAuthenticated) {
      toast.error(t('products.loginRequired'), t('products.loginToAddCart'));
      return;
    }

    if (user?.role !== 'customer') {
      toast.error(t('products.customersOnly'), t('products.customersOnlyDesc'));
      return;
    }

    if (quantity < product.minimum_order) {
      toast.error(t('products.invalidQuantity'), `${t('products.minQuantityError')} ${product.minimum_order}`);
      return;
    }

    if (quantity > product.available_quantity) {
      toast.error(t('products.invalidQuantity'), t('products.maxQuantityError'));
      return;
    }

    try {
      await axios.post('/orders/cart/add', null, {
        params: {
          product_id: product.id,
          quantity: quantity
        }
      });
      toast.success(t('toast.success'), t('products.addedToCart'));
    } catch (error) {
      console.error('Error adding to cart:', error);
      toast.error(t('toast.error'), t('products.errorLoadingProducts'));
    }
  };

  const startChat = async () => {
    if (!isAuthenticated) {
      toast.error(t('products.loginRequired'), t('products.loginToContact'));
      return;
    }

    // Navigate to chat with supplier
    window.location.href = `/chat?with=${supplier.id}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">{t('products.productNotFound')}</h1>
          <Link to="/products" className="btn-primary">
            {t('products.backToProducts')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-8">
          <ol className="flex items-center space-x-2 space-x-reverse">
            <li>
              <Link to="/" className="text-gray-500 hover:text-gray-700">
                {t('products.home')}
              </Link>
            </li>
            <li className="text-gray-300">/</li>
            <li>
              <Link to="/products" className="text-gray-500 hover:text-gray-700">
                {t('products.breadcrumbProducts')}
              </Link>
            </li>
            <li className="text-gray-300">/</li>
            <li className="text-gray-900 font-medium">{getLocalizedName(product, i18n.language)}</li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
          {/* Product Images */}
          <div>
            <div className="aspect-w-1 aspect-h-1 bg-gray-200 rounded-2xl overflow-hidden mb-4 h-96">
              <DiwaniSmartImage
                src={product.images && product.images[selectedImage]}
                alt={getLocalizedName(product, i18n.language)}
                category={product.category}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Image Thumbnails */}
            {product.images && product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-4">
                {product.images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`aspect-w-1 aspect-h-1 rounded-lg overflow-hidden border-2 ${selectedImage === index ? 'border-blue-500' : 'border-gray-200'
                      }`}
                  >
                    <DiwaniSmartImage
                      src={image}
                      alt={`${getLocalizedName(product, i18n.language)} ${index + 1}`}
                      category={product.category}
                      className="w-full h-20 object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-4">{getLocalizedName(product, i18n.language)}</h1>

            {/* Rating */}
            <div className="flex items-center mb-6">
              <div className="flex items-center">
                {[...Array(5)].map((_, i) => (
                  i < Math.floor(product.rating) ? (
                    <StarIconSolid key={i} className="h-5 w-5 text-yellow-400" />
                  ) : (
                    <StarIcon key={i} className="h-5 w-5 text-gray-300" />
                  )
                ))}
              </div>
              <span className="text-sm text-gray-600 mr-2">
                ({product.total_reviews} {t('products.reviewsCount')})
              </span>
            </div>

            {/* Price */}
            <div className="mb-6">
              <span className="text-4xl font-bold text-blue-600">{product.price} {t('products.sar')}</span>
              <span className="text-lg text-gray-600 mr-2">/{product.unit}</span>
            </div>

            {/* Description */}
            <div className="mb-8">
              <h2 className="text-lg font-bold text-gray-900 mb-4">{t('products.description')}</h2>
              <div className="prose prose-blue text-gray-600">
                <p>{getLocalizedDescription(product, i18n.language)}</p>
              </div>
            </div>
            {/* Specifications Section - Prepared for AI Generated Data */}
            <div className="mb-8 border-t border-gray-100 pt-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <ShieldCheckIcon className="h-5 w-5 ml-2 text-blue-500" />
                {t('products.technicalSpecs')}
              </h3>

              {product.specifications && Object.keys(product.specifications).length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-4">
                  {Object.entries(product.specifications).map(([key, value]) => (
                    <div key={key} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span className="text-gray-600 text-sm">{key}</span>
                      <span className="text-gray-900 font-medium text-sm">{value}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-gray-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-500">{t('products.noSpecsAvailable')}</p>
                </div>
              )}
            </div>

            {/* Availability */}
            <div className="mb-6">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">{t('products.available')}:</span>
                <span className={`font-medium ${product.available_quantity > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                  {product.available_quantity > 0
                    ? `${product.available_quantity} ${product.unit}`
                    : t('products.unavailable')
                  }
                </span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span className="text-gray-600">{t('products.minOrderFor')}:</span>
                <span className="text-gray-900 font-medium">
                  {product.minimum_order} {product.unit}
                </span>
              </div>
            </div>

            {/* Quantity and Add to Cart */}
            {isAuthenticated && user?.role === 'customer' && (
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('products.quantity')}
                </label>
                <div className="flex items-center space-x-4 space-x-reverse mb-4">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={product.minimum_order}
                    max={product.available_quantity}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-20 text-center input-field"
                  />
                  <button
                    onClick={() => setQuantity(Math.min(product.available_quantity, quantity + 1))}
                    className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50"
                  >
                    +
                  </button>
                  <span className="text-sm text-gray-600">{product.unit}</span>
                </div>

                <div className="flex space-x-4 space-x-reverse">
                  <button
                    onClick={addToCart}
                    disabled={product.available_quantity === 0}
                    className="flex-1 btn-primary flex items-center justify-center"
                  >
                    <ShoppingCartIcon className="h-5 w-5 ml-2" />
                    {t('products.addToCart')}
                  </button>
                  <button
                    onClick={startChat}
                    className="btn-secondary flex items-center justify-center"
                  >
                    <ChatBubbleLeftRightIcon className="h-5 w-5 ml-2" />
                    {t('products.contact')}
                  </button>
                </div>
              </div>
            )}

            {/* Trust Badges */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-gray-200">
              <div className="text-center">
                <ShieldCheckIcon className="h-8 w-8 text-green-500 mx-auto mb-2" />
                <p className="text-xs text-gray-600">{t('products.guaranteedQuality')}</p>
              </div>
              <div className="text-center">
                <TruckIcon className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                <p className="text-xs text-gray-600">{t('products.fastDelivery')}</p>
              </div>
              <div className="text-center">
                <ChatBubbleLeftRightIcon className="h-8 w-8 text-purple-500 mx-auto mb-2" />
                <p className="text-xs text-gray-600">{t('products.technicalSupport')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Supplier Info */}
        {supplier && (
          <div className="card mb-12">
            <div className="card-header">
              <h2 className="text-xl font-semibold text-gray-900">{t('products.supplierInfo')}</h2>
            </div>
            <div className="card-body">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center ml-4">
                    <BuildingStorefrontIcon className="h-8 w-8 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{supplier.company_name}</h3>
                    <p className="text-gray-600">{supplier.business_description}</p>
                    <div className="flex items-center mt-2">
                      <div className="flex items-center ml-4">
                        {[...Array(5)].map((_, i) => (
                          i < Math.floor(supplier.rating) ? (
                            <StarIconSolid key={i} className="h-4 w-4 text-yellow-400" />
                          ) : (
                            <StarIcon key={i} className="h-4 w-4 text-gray-300" />
                          )
                        ))}
                      </div>
                      <span className="text-sm text-gray-600">({supplier.total_reviews} {t('products.reviewsCount')})</span>
                    </div>
                  </div>
                </div>
                <div className="text-left">
                  <Link
                    to={`/suppliers/${supplier.id}`}
                    className="btn-secondary mb-2 block"
                  >
                    {t('products.viewStore')}
                  </Link>
                  {isAuthenticated && (
                    <button
                      onClick={startChat}
                      className="btn-primary flex items-center"
                    >
                      <ChatBubbleLeftRightIcon className="h-4 w-4 ml-1" />
                      {t('products.contact')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reviews Section */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-xl font-semibold text-gray-900">{t('products.reviewsTitle')}</h2>
          </div>
          <div className="card-body">
            {reviews.length > 0 ? (
              <div className="space-y-6">
                {reviews.map((review) => (
                  <div key={review.id} className="border-b border-gray-200 pb-6 last:border-b-0 last:pb-0">
                    <div className="flex items-center mb-3">
                      <div className="flex items-center">
                        {[...Array(5)].map((_, i) => (
                          i < review.rating ? (
                            <StarIconSolid key={i} className="h-4 w-4 text-yellow-400" />
                          ) : (
                            <StarIcon key={i} className="h-4 w-4 text-gray-300" />
                          )
                        ))}
                      </div>
                      <span className="text-sm text-gray-600 mr-3">
                        {new Date(review.created_at).toLocaleDateString('ar-SA')}
                      </span>
                    </div>
                    <p className="text-gray-700">{review.comment}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <StarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">{t('products.noReviews')}</p>
                <p className="text-sm text-gray-400">{t('products.beFirstToReview')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;