/**
 * i18n Content Helper - عرض المحتوى الديناميكي حسب اللغة
 * =======================================================
 * 
 * يستخدم لعرض أسماء وأوصاف المنتجات والتصنيفات باللغة الصحيحة
 */

import i18n from '../i18n';

/**
 * الحصول على القيمة المترجمة لحقل معين
 * @param {Object} item - الكائن (منتج، تصنيف، إلخ)
 * @param {string} field - اسم الحقل (name, description, short_description)
 * @param {string} language - اللغة (اختياري، يستخدم اللغة الحالية إذا لم يُحدد)
 * @returns {string} - القيمة باللغة المطلوبة
 */
export const getLocalizedField = (item, field, language = null) => {
                                        if (!item) return '';

                                        const lang = language || i18n.language || 'ar';
                                        const enField = `${field}_en`;

                                        // إذا كانت اللغة إنجليزية والحقل الإنجليزي موجود وغير فارغ
                                        if (lang === 'en' && item[enField] && item[enField].trim()) {
                                                                                return item[enField];
                                        }

                                        // الرجوع للحقل الأساسي (عربي)
                                        return item[field] || '';
};

/**
 * الحصول على اسم المنتج/التصنيف باللغة الصحيحة
 */
export const getLocalizedName = (item, language = null) => {
                                        return getLocalizedField(item, 'name', language);
};

/**
 * الحصول على الوصف باللغة الصحيحة
 */
export const getLocalizedDescription = (item, language = null) => {
                                        return getLocalizedField(item, 'description', language);
};

/**
 * الحصول على الوصف القصير باللغة الصحيحة
 */
export const getLocalizedShortDescription = (item, language = null) => {
                                        return getLocalizedField(item, 'short_description', language);
};

/**
 * تحويل كائن لعرض جميع الحقول باللغة الصحيحة
 */
export const localizeItem = (item, fields = ['name', 'description', 'short_description'], language = null) => {
                                        if (!item) return item;

                                        const localized = { ...item };
                                        fields.forEach(field => {
                                                                                localized[`${field}_localized`] = getLocalizedField(item, field, language);
                                        });

                                        return localized;
};

export default {
                                        getLocalizedField,
                                        getLocalizedName,
                                        getLocalizedDescription,
                                        getLocalizedShortDescription,
                                        localizeItem
};
