import React, { createContext, useContext, useReducer, useEffect } from 'react';
import axios from '../config/axios/interceptors';

// Auth Context
const AuthContext = createContext();

const authReducer = (state, action) => {
                                        switch (action.type) {
                                                                                case 'LOGIN_SUCCESS':
                                                                                                                        localStorage.setItem('token', action.payload.access_token);
                                                                                                                        localStorage.setItem('user', JSON.stringify(action.payload.user));
                                                                                                                        axios.defaults.headers.common['Authorization'] = `Bearer ${action.payload.access_token}`;
                                                                                                                        return {
                                                                                                                                                                ...state,
                                                                                                                                                                isAuthenticated: true,
                                                                                                                                                                user: action.payload.user,
                                                                                                                                                                token: action.payload.access_token,
                                                                                                                                                                loading: false
                                                                                                                        };
                                                                                case 'LOGOUT':
                                                                                                                        localStorage.removeItem('token');
                                                                                                                        localStorage.removeItem('user');
                                                                                                                        delete axios.defaults.headers.common['Authorization'];
                                                                                                                        return {
                                                                                                                                                                ...state,
                                                                                                                                                                isAuthenticated: false,
                                                                                                                                                                user: null,
                                                                                                                                                                token: null,
                                                                                                                                                                loading: false
                                                                                                                        };
                                                                                case 'SET_LOADING':
                                                                                                                        return {
                                                                                                                                                                ...state,
                                                                                                                                                                loading: action.payload
                                                                                                                        };
                                                                                case 'LOAD_USER':
                                                                                                                        const token = localStorage.getItem('token');
                                                                                                                        const user = localStorage.getItem('user');
                                                                                                                        if (token && user) {
                                                                                                                                                                axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                                                                                                                                                                return {
                                                                                                                                                                                                        ...state,
                                                                                                                                                                                                        isAuthenticated: true,
                                                                                                                                                                                                        user: JSON.parse(user),
                                                                                                                                                                                                        token: token,
                                                                                                                                                                                                        loading: false
                                                                                                                                                                };
                                                                                                                        }
                                                                                                                        return {
                                                                                                                                                                ...state,
                                                                                                                                                                loading: false
                                                                                                                        };
                                                                                default:
                                                                                                                        return state;
                                        }
};

export const AuthProvider = ({ children }) => {
                                        const [state, dispatch] = useReducer(authReducer, {
                                                                                isAuthenticated: false,
                                                                                user: null,
                                                                                token: null,
                                                                                loading: true
                                        });

                                        useEffect(() => {
                                                                                dispatch({ type: 'LOAD_USER' });
                                        }, []);

                                        const login = async (authData) => {
                                                                                try {
                                                                                                                        dispatch({ type: 'SET_LOADING', payload: true });
                                                                                                                        // إذا كانت البيانات تحتوي على token مباشرة (من صفحة تسجيل الدخول الجديدة)
                                                                                                                        if (authData.access_token) {
                                                                                                                                                                dispatch({ type: 'LOGIN_SUCCESS', payload: authData });
                                                                                                                                                                return { success: true };
                                                                                                                        }
                                                                                                                        // للتوافق مع الطريقة القديمة (إذا احتجنا)
                                                                                                                        const response = await axios.post('/users/auth/login', authData);
                                                                                                                        dispatch({ type: 'LOGIN_SUCCESS', payload: response.data });
                                                                                                                        return { success: true };
                                                                                } catch (error) {
                                                                                                                        dispatch({ type: 'SET_LOADING', payload: false });
                                                                                                                        return {
                                                                                                                                                                success: false,
                                                                                                                                                                error: error.response?.data?.detail || 'حدث خطأ في تسجيل الدخول'
                                                                                                                        };
                                                                                }
                                        };

                                        const register = async (userData) => {
                                                                                try {
                                                                                                                        dispatch({ type: 'SET_LOADING', payload: true });
                                                                                                                        // Note: Registration is now handled directly in RegisterPage with phone+OTP
                                                                                                                        // This is kept for legacy compatibility
                                                                                                                        const response = await axios.post('/users/auth/register/customer', userData);
                                                                                                                        dispatch({ type: 'LOGIN_SUCCESS', payload: response.data });
                                                                                                                        return { success: true };
                                                                                } catch (error) {
                                                                                                                        dispatch({ type: 'SET_LOADING', payload: false });
                                                                                                                        return {
                                                                                                                                                                success: false,
                                                                                                                                                                error: error.response?.data?.detail || 'حدث خطأ في التسجيل'
                                                                                                                        };
                                                                                }
                                        };

                                        const logout = () => {
                                                                                dispatch({ type: 'LOGOUT' });
                                        };

                                        return (
                                                                                <AuthContext.Provider value={{
                                                                                                                        ...state,
                                                                                                                        login,
                                                                                                                        register,
                                                                                                                        logout
                                                                                }}>
                                                                                                                        {children}
                                                                                </AuthContext.Provider>
                                        );
};

export const useAuth = () => {
                                        const context = useContext(AuthContext);
                                        if (!context) {
                                                                                throw new Error('useAuth must be used within AuthProvider');
                                        }
                                        return context;
};
