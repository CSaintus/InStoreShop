// src/screens/auth/SignUpScreen.tsx - COMPREHENSIVE SIGNUP
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../stores/auth.store';
import { supabase } from '../../lib/supabase';

type UserRole = 'customer' | 'store_owner' | 'affiliate';

export const SignUpScreen = ({ navigation }: any) => {
  const [step, setStep] = useState<'role' | 'details'>('role');
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);

  const roles = [
    {
      id: 'store_owner' as UserRole,
      title: 'Merchant / Business / Store',
      description: 'Manage your store, inventory, employees, and sales',
      features: [
        'Upload inventory via CSV or API',
        'Create product reels and promotions',
        'Manage employees and affiliates',
        'View detailed analytics',
        'Set up discounts and specials'
      ],
      icon: 'storefront' as const,
      color: '#34C759',
      gradient: ['#34C759', '#28A745'],
    },
    {
      id: 'customer' as UserRole,
      title: 'Individual / Customer / User',
      description: 'Shop from your favorite stores in one app',
      features: [
        'Scan products in-store',
        'Checkout with your phone',
        'View exclusive deals',
        'Track your orders',
        'Save favorite products'
      ],
      icon: 'person' as const,
      color: '#007AFF',
      gradient: ['#007AFF', '#0051D5'],
    },
    {
      id: 'affiliate' as UserRole,
      title: 'Freelancer / Affiliate',
      description: 'Earn commissions by promoting stores',
      features: [
        'Get your unique referral code',
        'Share via QR code or link',
        'Track your referrals',
        'Earn 5-15% commission',
        'Request payouts anytime'
      ],
      icon: 'star' as const,
      color: '#FF9500',
      gradient: ['#FF9500', '#FF6B00'],
    },
  ];

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setStep('details');
  };

  const handleSignUp = async () => {
    if (!selectedRole) {
      Alert.alert('Error', 'Please select an account type');
      return;
    }

    if (!email || !password || !fullName) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (selectedRole === 'store_owner' && !businessName) {
      Alert.alert('Error', 'Please enter your business name');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    try {
      setLoading(true);

      // Sign up user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: selectedRole,
          },
        },
      });

      if (signUpError) throw signUpError;

      if (authData.user) {
        // Update profile with role
        const { error: profileError } = await supabase
          .from('profiles')
          .update({ 
            role: selectedRole, 
            full_name: fullName 
          })
          .eq('id', authData.user.id);

        if (profileError) throw profileError;

        // Create role-specific records
        if (selectedRole === 'affiliate') {
          // Create affiliate account (pending approval)
          const { error: affiliateError } = await supabase.rpc(
            'create_affiliate_account',
            { p_user_id: authData.user.id }
          );

          if (affiliateError) {
            console.error('Error creating affiliate:', affiliateError);
          }

          Alert.alert(
            'Application Submitted! 🎉',
            'Your affiliate application is pending approval. You\'ll be notified once approved. You can still use the app as a customer!',
            [{ text: 'OK' }]
          );
        } else if (selectedRole === 'store_owner') {
          // Store owner needs to be linked to a store
          // For now, they're pending approval
          Alert.alert(
            'Application Submitted! 🏪',
            `Welcome ${businessName}! Your store application is being reviewed. We'll contact you at ${email} within 24 hours to complete your setup.`,
            [{ text: 'OK' }]
          );
        } else {
          // Customer - ready to use
          Alert.alert(
            'Welcome! 🛒',
            'Your account is ready! Start shopping at your favorite stores.',
            [{ text: 'Let\'s Go!' }]
          );
        }
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  if (step === 'role') {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>Join InStore Shop</Text>
          <Text style={styles.subtitle}>Choose your account type</Text>

          <View style={styles.rolesContainer}>
            {roles.map((role) => (
              <TouchableOpacity
                key={role.id}
                style={styles.roleCard}
                onPress={() => handleRoleSelect(role.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.roleHeader, { backgroundColor: role.color }]}>
                  <Ionicons name={role.icon} size={40} color="#fff" />
                </View>
                
                <View style={styles.roleBody}>
                  <Text style={styles.roleTitle}>{role.title}</Text>
                  <Text style={styles.roleDescription}>{role.description}</Text>
                  
                  <View style={styles.featuresContainer}>
                    {role.features.map((feature, index) => (
                      <View key={index} style={styles.featureRow}>
                        <Ionicons name="checkmark-circle" size={16} color={role.color} />
                        <Text style={styles.featureText}>{feature}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={[styles.selectButton, { backgroundColor: role.color }]}>
                    <Text style={styles.selectButtonText}>Select</Text>
                    <Ionicons name="arrow-forward" size={20} color="#fff" />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity 
            style={styles.signInLink}
            onPress={() => navigation.navigate('SignIn')}
          >
            <Text style={styles.signInText}>
              Already have an account? <Text style={styles.signInBold}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  // Details step
  const selectedRoleData = roles.find(r => r.id === selectedRole);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Back button */}
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => setStep('role')}
        >
          <Ionicons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>

        {/* Header */}
        <View style={[styles.detailsHeader, { backgroundColor: selectedRoleData?.color }]}>
          <Ionicons name={selectedRoleData?.icon} size={48} color="#fff" />
          <Text style={styles.detailsTitle}>{selectedRoleData?.title}</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Text style={styles.formTitle}>Create Your Account</Text>

          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />
          </View>

          {selectedRole === 'store_owner' && (
            <View style={styles.inputContainer}>
              <Ionicons name="storefront-outline" size={20} color="#666" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Business Name *"
                value={businessName}
                onChangeText={setBusinessName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email *"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Password (min 6 characters) *"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {/* Info based on role */}
          {selectedRole === 'affiliate' && (
            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={24} color="#FF9500" />
              <Text style={styles.infoText}>
                Your application will be reviewed. Approval typically takes 1-2 business days.
              </Text>
            </View>
          )}

          {selectedRole === 'store_owner' && (
            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={24} color="#34C759" />
              <Text style={styles.infoText}>
                Our team will contact you within 24 hours to verify your business and complete setup.
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.signUpButton,
              { backgroundColor: selectedRoleData?.color },
              loading && styles.buttonDisabled
            ]}
            onPress={handleSignUp}
            disabled={loading}
          >
            <Text style={styles.signUpButtonText}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.termsText}>
            By creating an account, you agree to our Terms of Service and Privacy Policy
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginBottom: 32,
  },
  rolesContainer: {
    gap: 20,
    marginBottom: 32,
  },
  roleCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  roleHeader: {
    padding: 24,
    alignItems: 'center',
  },
  roleBody: {
    padding: 20,
  },
  roleTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  roleDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
    lineHeight: 20,
  },
  featuresContainer: {
    gap: 8,
    marginBottom: 20,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    flex: 1,
    fontSize: 13,
    color: '#333',
  },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  selectButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  signInLink: {
    alignItems: 'center',
    marginTop: 16,
  },
  signInText: {
    fontSize: 14,
    color: '#666',
  },
  signInBold: {
    color: '#007AFF',
    fontWeight: '600',
  },
  backButton: {
    marginBottom: 20,
  },
  detailsHeader: {
    alignItems: 'center',
    padding: 32,
    borderRadius: 16,
    marginBottom: 32,
  },
  detailsTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginTop: 12,
    textAlign: 'center',
  },
  form: {
    gap: 16,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#FFF9E6',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  signUpButton: {
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  signUpButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  termsText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    lineHeight: 18,
  },
});