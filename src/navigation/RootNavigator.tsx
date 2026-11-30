import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { View } from 'react-native';
import { LAUNCH_BACKGROUND } from '../constants/launchBrand';
import { useAuth } from '../context/AuthContext';
import { navigationRef } from './navigationRef';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { VerifyEmailScreen } from '../screens/auth/VerifyEmailScreen';
import { MechanicNavigator } from './MechanicNavigator';
import { OwnerNavigator } from './OwnerNavigator';
import type { AuthStackParamList, RootStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
    </AuthStack.Navigator>
  );
}

export function RootNavigator() {
  const { user, isLoading, getActiveRole } = useAuth();

  if (isLoading) {
    // The branded loading screen (SplashGate) covers this; render nothing that could flash
    // (previously a second "Signing you in…" spinner sat here).
    return <View style={{ flex: 1, backgroundColor: LAUNCH_BACKGROUND }} />;
  }

  const activeRole = getActiveRole();

  return (
    <NavigationContainer ref={navigationRef}>
      {/* Fade between auth ↔ verify ↔ app (e.g. sign in → dashboard) instead of a push. */}
      <RootStack.Navigator screenOptions={{ headerShown: false, animation: 'fade', animationDuration: 300 }}>
        {!user ? (
          <RootStack.Screen name="Auth" component={AuthNavigator} />
        ) : !user.email_verified_at ? (
          <RootStack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
        ) : activeRole === 'mechanic' ? (
          <RootStack.Screen name="MechanicApp" component={MechanicNavigator} options={{ headerShown: false }} />
        ) : (
          <RootStack.Screen name="OwnerApp" component={OwnerNavigator} options={{ headerShown: false }} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
