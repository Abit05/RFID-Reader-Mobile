export const API_CONFIG = {
  BASE_URL: 'http://192.168.137.1:3000', // Replace with your actual IP
  TIMEOUT: 10000,
};

export const ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    PROFILE: '/auth/profile',
    CHANGE_PASSWORD: '/auth/change-password',
    NFC_LOGIN: '/auth/nfc-login',
    EMPLOYEE_LOGIN: '/auth/employee-login',
  },
  EMPLOYEES: {
    BASE: '/employees',
    CHECK_UID: '/employees/check-uid',
    REGISTER_WITH_EMAIL: '/employees/register-with-email',
  },
};