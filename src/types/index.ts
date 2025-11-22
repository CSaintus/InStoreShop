// ============================================
// AUTH TYPES
// ============================================
export * from './reels.types';

export interface User {
    id: string;
    email: string;
    full_name?: string;
    phone?: string;
    avatar_url?: string;
    created_at: string;
    updated_at: string;
  }
  
  export interface Session {
    access_token: string;
    refresh_token: string;
    expires_at: number;
    user: User;
  }
  
  export interface LoginCredentials {
    email: string;
    password: string;
  }
  
  export interface RegisterCredentials extends LoginCredentials {
    full_name: string;
    phone?: string;
  }
  
  // ============================================
  // STORE TYPES
  // ============================================
  
  export interface Store {
    id: string;
    name: string;
    address: string;
    city: string;
    state: string;
    zip_code: string;
    latitude: number;
    longitude: number;
    phone?: string;
    hours?: StoreHours;
    is_active: boolean;
    distance?: number; // Calculated distance from user
  }
  
  export interface StoreHours {
    monday: DayHours;
    tuesday: DayHours;
    wednesday: DayHours;
    thursday: DayHours;
    friday: DayHours;
    saturday: DayHours;
    sunday: DayHours;
  }
  
  export interface DayHours {
    open: string; // "09:00"
    close: string; // "21:00"
    closed?: boolean;
  }
  
  // ============================================
  // PRODUCT TYPES
  // ============================================
  
  export interface Product {
    id: string;
    barcode: string;
    name: string;
    description?: string;
    price: number;
    image_url?: string;
    category?: string;
    brand?: string;
    stock_quantity: number;
    is_available: boolean;
    created_at: string;
    updated_at: string;
  }
  
  export interface StoreInventory {
    id: string;
    store_id: string;
    product_id: string;
    quantity: number;
    price?: number; // Store-specific price override
    updated_at: string;
  }
  
  // ============================================
  // CART TYPES
  // ============================================
  
  export interface CartItem {
    id: string;
    product: Product;
    quantity: number;
    subtotal: number;
  }
  
  export interface Cart {
    items: CartItem[];
    store_id: string;
    total: number;
    tax: number;
    grand_total: number;
  }
  
  // ============================================
  // ORDER TYPES
  // ============================================
  
  export interface Order {
    id: string;
    user_id: string;
    store_id: string;
    total_amount: number;
    tax_amount: number;
    status: OrderStatus;
    payment_method_id: string;
    qr_code_data: string;
    qr_code_expires_at: string;
    verified_at?: string;
    created_at: string;
    updated_at: string;
    items: OrderItem[];
    store?: Store;
  }
  
  export enum OrderStatus {
    PENDING = 'pending',
    PAID = 'paid',
    VERIFIED = 'verified',
    COMPLETED = 'completed',
    CANCELLED = 'cancelled'
  }
  
  export interface OrderItem {
    id: string;
    order_id: string;
    product_id: string;
    product: Product;
    quantity: number;
    unit_price: number;
    subtotal: number;
    created_at: string;
  }
  
  // ============================================
  // PAYMENT TYPES
  // ============================================
  
  export interface PaymentMethod {
    id: string;
    user_id: string;
    type: 'card' | 'wallet';
    last_four?: string;
    brand?: string; // 'visa', 'mastercard', etc.
    stripe_payment_method_id: string;
    is_default: boolean;
    created_at: string;
  }
  
  export interface PaymentIntent {
    id: string;
    amount: number;
    currency: string;
    status: string;
    client_secret: string;
  }
  
  // ============================================
  // QR CODE TYPES
  // ============================================
  
  export interface QRCodeData {
    orderId: string;
    userId: string;
    storeId: string;
    totalAmount: number;
    itemCount: number;
    timestamp: string;
    signature: string;
  }
  
  // ============================================
  // API RESPONSE TYPES
  // ============================================
  
  export interface ApiResponse<T> {
    data?: T;
    error?: ApiError;
    success: boolean;
  }
  
  export interface ApiError {
    message: string;
    code?: string;
    details?: any;
  }
  
  // ============================================
  // LOCATION TYPES
  // ============================================
  
  export interface Location {
    latitude: number;
    longitude: number;
    accuracy?: number;
  }
  
  export interface LocationPermission {
    granted: boolean;
    canAskAgain: boolean;
  }
  
  // ============================================
  // SCANNER TYPES
  // ============================================
  
  export interface BarcodeData {
    type: string;
    data: string;
  }
  
  export interface ScannerPermission {
    granted: boolean;
    canAskAgain: boolean;
  }
  
  // ============================================
  // FORM TYPES
  // ============================================
  
  export interface LoginForm {
    email: string;
    password: string;
  }
  
  export interface RegisterForm {
    email: string;
    password: string;
    confirmPassword: string;
    full_name: string;
    phone?: string;
  }
  
  export interface CheckoutForm {
    payment_method_id: string;
    save_payment_method?: boolean;
  }
  
  // ============================================
  // NAVIGATION TYPES
  // ============================================
  
  export type RootStackParamList = {
    Auth: undefined;
    Main: undefined;
    StoreLocator: undefined;
  };
  
  export type AuthStackParamList = {
    Login: undefined;
    Register: undefined;
    ForgotPassword: undefined;
  };
  
  export type MainTabParamList = {
    Home: undefined;
    Scan: undefined;
    Cart: undefined;
    Profile: undefined;
  };
  
  export type HomeStackParamList = {
    HomeScreen: undefined;
    ProductDetail: { productId: string };
  };
  
  export type CartStackParamList = {
    CartScreen: undefined;
    Checkout: undefined;
    Payment: undefined;
    Receipt: { orderId: string };
  };
  
  export type ProfileStackParamList = {
    ProfileScreen: undefined;
    OrderHistory: undefined;
    PaymentMethods: undefined;
    StorePreferences: undefined;
    Settings: undefined;
  };