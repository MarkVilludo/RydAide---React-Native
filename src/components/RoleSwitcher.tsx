import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { addRole } from '../api/userRoles';
import { getApiErrorMessage } from '../api/client';
import { colors } from '../theme/colors';
import { DrawerIcon } from './DrawerIcons';
import type { UserRole } from '../api/types';

interface RoleSwitcherProps {
  onNavigateToMechanicOnboarding?: () => void;
}

export function RoleSwitcher({ onNavigateToMechanicOnboarding }: RoleSwitcherProps) {
  const { user, getActiveRole, switchUserRole, setCurrentUser } = useAuth();
  const [switching, setSwitching] = useState(false);
  const [adding, setAdding] = useState(false);

  if (!user) return null;

  const activeRole = getActiveRole();
  const userRoles = user.roles ?? [user.role];
  const hasMultipleRoles = userRoles.length > 1;
  const isMechanic = activeRole === 'mechanic';
  const isOwner = activeRole === 'owner';

  const handleSwitch = async (newRole: UserRole) => {
    if (newRole === activeRole) return;
    if (newRole !== 'owner' && newRole !== 'mechanic') {
      Alert.alert('Invalid role', 'Only owner and mechanic roles can be switched.');
      return;
    }
    
    setSwitching(true);
    try {
      await switchUserRole(newRole);
    } catch (error) {
      Alert.alert('Could not switch role', getApiErrorMessage(error));
    } finally {
      setSwitching(false);
    }
  };

  const handleAddRole = async (roleToAdd: 'owner' | 'mechanic') => {
    if (roleToAdd === 'mechanic') {
      Alert.alert(
        'Become a mechanic?',
        'You can accept help requests and manage your mechanic profile. Continue to set up your listing.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Set up profile',
            onPress: () => {
              onNavigateToMechanicOnboarding?.();
            },
          },
        ],
      );
      return;
    }

    Alert.alert(
      'Become a vehicle owner?',
      'You can request roadside help and manage vehicles.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          onPress: async () => {
            setAdding(true);
            try {
              const result = await addRole(roleToAdd);
              setCurrentUser({
                ...user,
                roles: result.roles,
                active_role: result.active_role,
              });
              Alert.alert('Role added', `You can now switch between ${result.roles.join(' and ')} roles.`);
            } catch (error) {
              Alert.alert('Could not add role', getApiErrorMessage(error));
            } finally {
              setAdding(false);
            }
          },
        },
      ],
    );
  };

  const roleLabel = (role: UserRole): string => {
    switch (role) {
      case 'mechanic':
        return 'Mechanic';
      case 'owner':
        return 'Vehicle owner';
      case 'supplier':
        return 'Supplier';
      case 'admin':
        return 'Admin';
      default:
        return role;
    }
  };

  const roleIcon = (role: UserRole) => {
    switch (role) {
      case 'mechanic':
        return 'wrench' as const;
      case 'owner':
        return 'car' as const;
      default:
        return 'user' as const;
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Active role
        </Text>
      </View>
      <View style={styles.cardBody}>
        {hasMultipleRoles ? (
          <>
            <Text style={styles.helper}>You have multiple roles. Tap to switch:</Text>
            <View style={styles.roleList}>
              {userRoles.map((role) => {
                const isActive = role === activeRole;
                return (
                  <Pressable
                    key={role}
                    style={[styles.roleOption, isActive && styles.roleOptionActive]}
                    onPress={() => void handleSwitch(role)}
                    disabled={isActive || switching}
                    accessibilityRole="button"
                    accessibilityLabel={`${roleLabel(role)}${isActive ? ' - currently active' : ''}`}
                    accessibilityState={{ selected: isActive, disabled: isActive || switching }}
                  >
                    <DrawerIcon name={roleIcon(role)} size={22} color={isActive ? colors.primary : colors.muted} />
                    <View style={styles.flex}>
                      <Text style={[styles.roleLabel, isActive && styles.roleLabelActive]}>{roleLabel(role)}</Text>
                      {isActive ? <Text style={styles.activeLabel}>Active</Text> : null}
                    </View>
                    {switching && !isActive ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : isActive ? (
                      <View style={styles.checkmark}>
                        <Text style={styles.checkmarkIcon}>✓</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <View style={styles.singleRole}>
            <DrawerIcon name={roleIcon(activeRole!)} size={28} color={colors.primary} />
            <View style={styles.flex}>
              <Text style={styles.singleRoleLabel}>{roleLabel(activeRole!)}</Text>
              <Text style={styles.helper}>Your account type</Text>
            </View>
          </View>
        )}

        {!userRoles.includes('mechanic') && isOwner ? (
          <Pressable
            style={styles.addRoleButton}
            onPress={() => void handleAddRole('mechanic')}
            disabled={adding}
            accessibilityRole="button"
            accessibilityLabel="Become a mechanic"
          >
            {adding ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Text style={styles.plusIcon}>+</Text>
                <Text style={styles.addRoleText}>Become a mechanic</Text>
              </>
            )}
          </Pressable>
        ) : !userRoles.includes('owner') && isMechanic ? (
          <Pressable
            style={styles.addRoleButton}
            onPress={() => void handleAddRole('owner')}
            disabled={adding}
            accessibilityRole="button"
            accessibilityLabel="Become a vehicle owner"
          >
            {adding ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Text style={styles.plusIcon}>+</Text>
                <Text style={styles.addRoleText}>Become a vehicle owner</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    marginTop: 12,
    marginHorizontal: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  helper: {
    fontSize: 13,
    color: colors.muted,
    marginBottom: 10,
    lineHeight: 18,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  roleList: {
    gap: 8,
  },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  roleOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  roleLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  roleLabelActive: {
    color: colors.primaryInk,
    fontWeight: '800',
  },
  activeLabel: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
    marginTop: 1,
  },
  checkmark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmarkIcon: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  singleRole: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 8,
  },
  singleRoleLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  addRoleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    backgroundColor: colors.surface,
    minHeight: 48,
  },
  addRoleText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  plusIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
    lineHeight: 20,
  },
});
