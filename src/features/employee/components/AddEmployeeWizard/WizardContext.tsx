import React, { type ReactNode } from 'react';

/**
 * The multi-step add wizard (and its saved-draft state) was replaced by the
 * single Quick add screen. This provider stays so existing wrappers keep
 * compiling; it no longer holds any state.
 */
export const WizardProvider: React.FC<{ children: ReactNode }> = ({ children }) => <>{children}</>;
