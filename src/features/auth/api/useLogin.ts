import { useMutation, type UseMutationOptions } from '@tanstack/react-query';

import {
  forgotPassword,
  login,
  loginWithOTP,
  resetPasswordWithOtp,
  updatePassword,
  verifyLoginOtp,
} from './auth';

import type {
  LoginRequest,
  LoginResponse,
  LoginWithOtpRequest,
  VerifyLoginOtpRequest,
} from './authType';

export const useLogin = (options?: UseMutationOptions<LoginResponse, Error, LoginRequest>) => {
  return useMutation({
    ...options,
    mutationFn: (data: LoginRequest) => login(data),
  });
};

export const useLoginWithOTP = (options?: UseMutationOptions<void, Error, LoginWithOtpRequest>) => {
  return useMutation({
    ...options,
    mutationFn: (data: LoginWithOtpRequest) => loginWithOTP(data),
  });
};

export const useVerifyLoginOtp = (
  options?: UseMutationOptions<LoginResponse, Error, VerifyLoginOtpRequest>,
) => {
  return useMutation({
    ...options,
    mutationFn: (data: VerifyLoginOtpRequest) => verifyLoginOtp(data),
  });
};

export const useUpdatePassword = (
  options?: UseMutationOptions<void, Error, { old_password: string; new_password: string }>,
) => {
  return useMutation({
    ...options,
    mutationFn: (data) => updatePassword(data),
  });
};

export const useForgotPassword = (options?: UseMutationOptions<void, Error, { email: string }>) => {
  return useMutation({
    ...options,
    mutationFn: (data) => forgotPassword(data),
  });
};

export const useResetPasswordWithOtp = (
  options?: UseMutationOptions<void, Error, { email: string; otp: string; new_password: string }>,
) => {
  return useMutation({
    ...options,
    mutationFn: (data) => resetPasswordWithOtp(data),
  });
};
