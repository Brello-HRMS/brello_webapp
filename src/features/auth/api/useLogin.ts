import { useMutation, type UseMutationOptions } from '@tanstack/react-query';

import { loginWithOTP, verifyLoginOtp } from './auth';

import type { LoginResponse, LoginWithOtpRequest, VerifyLoginOtpRequest } from './authType';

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
