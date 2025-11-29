import { useState, useEffect, useRef } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Share,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../stores/auth.store';
import { supabase } from '../../lib/supabase';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import ViewShot from 'react-native-view-shot';

type Tab = 'overview' | 'referrals' | 'earnings' | 'stores';

export const AffiliateDashboardScreen = () => {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [affiliateData, setAffiliateData] = useState<any>(null);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [storeRelationships, setStoreRelationships] = useState<any[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const qrRef = useRef<any>(null);

  useEffect(() => {
    loadAffiliateData();
  }, []);

  const loadAffiliateData = async () => {
    try {
      setLoading(true);

      // Get affiliate info
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      setAffiliateData(affiliate);

      if (affiliate) {
        await Promise.all([
          loadReferrals(affiliate.id),
          loadCommissions(affiliate.id),
          loadStoreRelationships(affiliate.id),
          loadPayoutRequests(affiliate.id),
        ]);
      }
    } catch (error) {
      console.error('Error loading affiliate data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadReferrals = async (affiliateId: string) => {
    const { data } = await supabase
      .from('referrals')
      .select(`
        *,
        referred_user:profiles!referrals_referred_user_id_fkey(full_name, email)
      `)
      .eq('affiliate_id', affiliateId)
      .order('created_at', { ascending: false });
    setReferrals(data || []);
  };

  const loadCommissions = async (affiliateId: string) => {
    const { data } = await supabase
      .from('commissions')
      .select(`
        *,
        order:orders(order_number, total, created_at),
        referred_user:profiles(full_name)
      `)
      .eq('affiliate_id', affiliateId)
      .order('created_at', { ascending: false });
    setCommissions(data || []);
  };

  const loadStoreRelationships = async (affiliateId: string) => {
    const { data } = await supabase
      .from('affiliate_store_relationships')
      .select(`
        *,
        store:stores(name, city)
      `)
      .eq('affiliate_id', affiliateId);
    setStoreRelationships(data || []);
  };

  const loadPayoutRequests = async (affiliateId: string) => {
    const { data } = await supabase
      .from('payout_requests')
      .select('*')
      .eq('affiliate_id', affiliateId)
      .order('created_at', { ascending: false });
    setPayoutRequests(data || []);
  };

  const handleCopyCode = async () => {
    if (affiliateData?.referral_code) {
      await Clipboard.setStringAsync(affiliateData.referral_code);
      Alert.alert('Copied! 📋', 'Referral code copied to clipboard');
    }
  };

  const handleShareCode = async () => {
    if (affiliateData?.referral_code) {
      try {
        await Share.share({
          message: `🎉 Join InStore Shop with my code: ${affiliateData.referral_code}\n\n✨ Shop from your favorite stores\n💰 Get exclusive deals\n📱 Checkout with your phone\n\nDownload: https://instore.app/ref/${affiliateData.referral_code}`,
          title: 'Join InStore Shop',
        });
      } catch (error) {
        console.error('Error sharing:', error);
      }
    }
  };

  const handleSaveQR = async () => {
    if (qrRef.current) {
      try {
        const uri = await qrRef.current.capture();
        Alert.alert('Success! 🎉', 'QR Code saved to gallery!');
      } catch (error) {
        Alert.alert('Error', 'Failed to save QR code');
      }
    }
  };

  // Payout Request Modal
  const PayoutModal = () => {
    const [amount, setAmount] = useState(
      affiliateData?.available_balance?.toFixed(2) || '0.00'
    );
    const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
    const [requesting, setRequesting] = useState(false);

    const methods = [
      { id: 'bank_transfer', name: 'Bank Transfer', icon: 'business' },
      { id: 'paypal', name: 'PayPal', icon: 'logo-paypal' },
      { id: 'venmo', name: 'Venmo', icon: 'cash' },
      { id: 'cash_app', name: 'Cash App', icon: 'card' },
    ];

    const handleRequestPayout = async () => {
      const payoutAmount = parseFloat(amount);

      if (payoutAmount < 50) {
        Alert.alert('Minimum Amount', 'Minimum payout is $50.00');
        return;
      }

      if (payoutAmount > affiliateData.available_balance) {
        Alert.alert('Insufficient Balance', 'Amount exceeds available balance');
        return;
      }

      try {
        setRequesting(true);

        await supabase.from('payout_requests').insert({
          affiliate_id: affiliateData.id,
          amount: payoutAmount,
          payment_method: paymentMethod,
        });

        Alert.alert(
          'Request Submitted! 💰',
          `Your payout request for $${payoutAmount.toFixed(
            2
          )} has been submitted. Processing typically takes 3-5 business days.`,
          [
            {
              text: 'OK',
              onPress: () => {
                setShowPayoutModal(false);
                loadAffiliateData();
              },
            },
          ]
        );
      } catch (error) {
        Alert.alert('Error', 'Failed to submit payout request');
      } finally {
        setRequesting(false);
      }
    };

    return (
      <Modal visible={showPayoutModal} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Request Payout</Text>
              <TouchableOpacity onPress={() => setShowPayoutModal(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <View style={styles.balanceCard}>
                <Text style={styles.balanceLabel}>Available Balance</Text>
                <Text style={styles.balanceAmount}>
                  ${affiliateData?.available_balance?.toFixed(2) || '0.00'}
                </Text>
              </View>

              <Text style={styles.label}>Payout Amount</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
              <Text style={styles.hint}>Minimum payout: $50.00</Text>

              <Text style={styles.label}>Payment Method</Text>
              <View style={styles.methodsGrid}>
                {methods.map((method) => (
                  <TouchableOpacity
                    key={method.id}
                    style={[
                      styles.methodCard,
                      paymentMethod === method.id && styles.methodCardActive,
                    ]}
                    onPress={() => setPaymentMethod(method.id)}
                  >
                    <Ionicons
                      name={method.icon as any}
                      size={24}
                      color={paymentMethod === method.id ? '#007AFF' : '#666'}
                    />
                    <Text
                      style={[
                        styles.methodName,
                        paymentMethod === method.id && styles.methodNameActive,
                      ]}
                    >
                      {method.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.infoBox}>
                <Ionicons name="information-circle" size={24} color="#007AFF" />
                <Text style={styles.infoText}>
                  Payouts are processed within 3-5 business days. You'll receive a
                  confirmation email once processed.
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.requestButton,
                  requesting && styles.buttonDisabled,
                ]}
                onPress={handleRequestPayout}
                disabled={requesting}
              >
                <Text style={styles.requestButtonText}>
                  {requesting ? 'Submitting...' : 'Submit Request'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // Overview Tab
  const renderOverview = () => {
    const isPending = affiliateData?.approval_status === 'pending';
    const isRejected = affiliateData?.approval_status === 'rejected';
    const isApproved = affiliateData?.approval_status === 'approved';

    return (
      <ScrollView style={styles.tabContent}>
        {/* Approval Status */}
        {isPending && (
          <View style={styles.statusBanner}>
            <View style={styles.statusIconContainer}>
              <Ionicons name="time-outline" size={48} color="#FF9500" />
            </View>
            <Text style={styles.statusTitle}>Application Under Review</Text>
            <Text style={styles.statusText}>
              Your affiliate application is being reviewed by our team. This
              typically takes 1-2 business days. We'll notify you once approved!
            </Text>
            <Text style={styles.statusNote}>
              You can still use the app as a customer while waiting.
            </Text>
          </View>
        )}

        {isRejected && (
          <View style={[styles.statusBanner, { backgroundColor: '#FFEBEE' }]}>
            <View style={styles.statusIconContainer}>
              <Ionicons name="close-circle-outline" size={48} color="#FF3B30" />
            </View>
            <Text style={styles.statusTitle}>Application Not Approved</Text>
            <Text style={styles.statusText}>
              {affiliateData.rejection_reason ||
                'Your application did not meet our current requirements.'}
            </Text>
            <TouchableOpacity style={styles.reapplyButton}>
              <Text style={styles.reapplyText}>Reapply</Text>
            </TouchableOpacity>
          </View>
        )}

        {isApproved && (
          <>
            {/* Referral Code Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your Referral Code</Text>

              <View style={styles.codeCard}>
                <View style={styles.codeDisplay}>
                  <Text style={styles.codeLabel}>CODE</Text>
                  <Text style={styles.codeText}>{affiliateData.referral_code}</Text>
                </View>

                <View style={styles.codeActions}>
                  <TouchableOpacity
                    style={styles.codeButton}
                    onPress={handleCopyCode}
                  >
                    <Ionicons name="copy-outline" size={24} color="#007AFF" />
                    <Text style={styles.codeButtonText}>Copy</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.codeButton}
                    onPress={handleShareCode}
                  >
                    <Ionicons name="share-outline" size={24} color="#007AFF" />
                    <Text style={styles.codeButtonText}>Share</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* QR Code */}
              <View style={styles.qrSection}>
                <Text style={styles.qrLabel}>QR Code</Text>
                <ViewShot ref={qrRef} style={styles.qrContainer}>
                  <QRCode
                    value={`https://instore.app/ref/${affiliateData.referral_code}`}
                    size={200}
                  />
                </ViewShot>
                <TouchableOpacity
                  style={styles.saveQRButton}
                  onPress={handleSaveQR}
                >
                  <Ionicons name="download-outline" size={20} color="#fff" />
                  <Text style={styles.saveQRText}>Save QR Code</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Performance Stats */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Performance</Text>

              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: '#E3F2FD' }]}>
                    <Ionicons name="people" size={24} color="#007AFF" />
                  </View>
                  <Text style={styles.statValue}>
                    {affiliateData.total_referrals || 0}
                  </Text>
                  <Text style={styles.statLabel}>Total Referrals</Text>
                </View>

                <View style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: '#E8F5E9' }]}>
                    <Ionicons name="person-add" size={24} color="#34C759" />
                  </View>
                  <Text style={styles.statValue}>
                    {affiliateData.active_customers || 0}
                  </Text>
                  <Text style={styles.statLabel}>Active</Text>
                </View>

                <View style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: '#FFF3E0' }]}>
                    <Ionicons name="cart" size={24} color="#FF9500" />
                  </View>
                  <Text style={styles.statValue}>
                    {affiliateData.total_orders || 0}
                  </Text>
                  <Text style={styles.statLabel}>Orders</Text>
                </View>

                <View style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: '#F3E5F5' }]}>
                    <Ionicons name="cash" size={24} color="#5856D6" />
                  </View>
                  <Text style={styles.statValue}>
                    ${affiliateData.total_sales?.toFixed(0) || '0'}
                  </Text>
                  <Text style={styles.statLabel}>Sales</Text>
                </View>
              </View>
            </View>

            {/* Earnings */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Earnings</Text>

              <View style={styles.earningsCard}>
                <View style={styles.earningsRow}>
                  <Text style={styles.earningsLabel}>Total Earned</Text>
                  <Text style={styles.earningsValue}>
                    ${affiliateData.total_commissions?.toFixed(2) || '0.00'}
                  </Text>
                </View>

                <View style={styles.earningsRow}>
                  <Text style={styles.earningsLabel}>Available Balance</Text>
                  <Text style={[styles.earningsValue, { color: '#34C759' }]}>
                    ${affiliateData.available_balance?.toFixed(2) || '0.00'}
                  </Text>
                </View>

                <View style={styles.earningsRow}>
                  <Text style={styles.earningsLabel}>Commission Rate</Text>
                  <Text style={styles.earningsValue}>
                    {affiliateData.commission_rate}%
                  </Text>
                </View>

                <View style={styles.earningsRow}>
                  <Text style={styles.earningsLabel}>Tier Level</Text>
                  <Text style={styles.tierBadge}>
                    {affiliateData.tier.toUpperCase()}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.payoutButton,
                    affiliateData.available_balance < 50 &&
                      styles.payoutButtonDisabled,
                  ]}
                  onPress={() => setShowPayoutModal(true)}
                  disabled={affiliateData.available_balance < 50}
                >
                  <Ionicons name="cash-outline" size={24} color="#fff" />
                  <Text style={styles.payoutButtonText}>Request Payout</Text>
                </TouchableOpacity>

                {affiliateData.available_balance < 50 && (
                  <Text style={styles.payoutNote}>
                    Minimum payout amount is $50.00
                  </Text>
                )}
              </View>
            </View>

            {/* Recent Payouts */}
            {payoutRequests.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Recent Payout Requests</Text>
                {payoutRequests.slice(0, 3).map((payout) => (
                  <View key={payout.id} style={styles.payoutCard}>
                    <View style={styles.payoutHeader}>
                      <Text style={styles.payoutAmount}>
                        ${payout.amount.toFixed(2)}
                      </Text>
                      <View
                        style={[
                          styles.payoutStatus,
                          payout.status === 'completed' &&
                            styles.payoutStatusCompleted,
                          payout.status === 'processing' &&
                            styles.payoutStatusProcessing,
                        ]}
                      >
                        <Text style={styles.payoutStatusText}>
                          {payout.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.payoutDate}>
                      {new Date(payout.created_at).toLocaleDateString()}
                    </Text>
                    <Text style={styles.payoutMethod}>{payout.payment_method}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    );
  };

  // Referrals Tab
  const renderReferrals = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          My Referrals ({referrals.length})
        </Text>

        {referrals.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={60} color="#ccc" />
            <Text style={styles.emptyText}>No referrals yet</Text>
            <Text style={styles.emptySubtext}>
              Share your code to start earning commissions!
            </Text>
            <TouchableOpacity
              style={styles.shareButton}
              onPress={handleShareCode}
            >
              <Ionicons name="share-outline" size={20} color="#fff" />
              <Text style={styles.shareButtonText}>Share Code</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.referralsList}>
            {referrals.map((referral) => (
              <View key={referral.id} style={styles.referralCard}>
                <View style={styles.referralAvatar}>
                  <Ionicons name="person" size={24} color="#007AFF" />
                </View>

                <View style={styles.referralInfo}>
                  <Text style={styles.referralName}>
                    {referral.referred_user?.full_name || 'User'}
                  </Text>
                  <Text style={styles.referralEmail}>
                    {referral.referred_user?.email}
                  </Text>
                  <View style={styles.referralStats}>
                    <View style={styles.referralStat}>
                      <Ionicons name="cart-outline" size={14} color="#666" />
                      <Text style={styles.referralStatText}>
                        {referral.total_purchases} orders
                      </Text>
                    </View>
                    <View style={styles.referralStat}>
                      <Ionicons name="cash-outline" size={14} color="#666" />
                      <Text style={styles.referralStatText}>
                        ${referral.total_spent?.toFixed(2) || '0.00'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.referralDate}>
                    Joined {new Date(referral.created_at).toLocaleDateString()}
                  </Text>
                </View>

                <View
                  style={[
                    styles.referralStatus,
                    referral.status === 'active' && styles.referralStatusActive,
                  ]}
                >
                  <Text style={styles.referralStatusText}>
                    {referral.status.toUpperCase()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );

  // Earnings Tab
  const renderEarnings = () => {
    const pendingCommissions = commissions.filter(
      (c) => c.status === 'pending' || c.status === 'approved'
    );
    const paidCommissions = commissions.filter((c) => c.status === 'paid');

    return (
      <ScrollView style={styles.tabContent}>
        {/* Summary */}
        <View style={styles.section}>
          <View style={styles.earningSummary}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Pending</Text>
              <Text style={styles.summaryValue}>
                $
                {pendingCommissions
                  .reduce((sum, c) => sum + parseFloat(c.commission_amount), 0)
                  .toFixed(2)}
              </Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Paid Out</Text>
              <Text style={[styles.summaryValue, { color: '#34C759' }]}>
                $
                {paidCommissions
                  .reduce((sum, c) => sum + parseFloat(c.commission_amount), 0)
                  .toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        {/* Commission History */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Commission History ({commissions.length})
          </Text>

          {commissions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="wallet-outline" size={60} color="#ccc" />
              <Text style={styles.emptyText}>No commissions yet</Text>
              <Text style={styles.emptySubtext}>
                Earnings appear when your referrals make purchases
              </Text>
            </View>
          ) : (
            <View style={styles.commissionsList}>
              {commissions.map((commission) => (
                <View key={commission.id} style={styles.commissionCard}>
                  <View style={styles.commissionIcon}>
                    <Ionicons name="cash" size={24} color="#34C759" />
                  </View>

                  <View style={styles.commissionInfo}>
                    <Text style={styles.commissionAmount}>
                      +${commission.commission_amount.toFixed(2)}
                    </Text>
                    <Text style={styles.commissionDetails}>
                      {commission.commission_rate}% of $
                      {commission.order_amount.toFixed(2)}
                    </Text>
                    <Text style={styles.commissionCustomer}>
                      {commission.referred_user?.full_name || 'Customer'}
                    </Text>
                    <Text style={styles.commissionDate}>
                      {new Date(commission.created_at).toLocaleDateString()}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.commissionStatus,
                      commission.status === 'paid' && styles.commissionStatusPaid,
                      commission.status === 'approved' &&
                        styles.commissionStatusApproved,
                    ]}
                  >
                    <Text style={styles.commissionStatusText}>
                      {commission.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    );
  };

  // Stores Tab
  const renderStores = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Partner Stores ({storeRelationships.length})
        </Text>

        {storeRelationships.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="storefront-outline" size={60} color="#ccc" />
            <Text style={styles.emptyText}>No store partnerships yet</Text>
            <Text style={styles.emptySubtext}>
              Connect with stores to earn higher commissions
            </Text>
          </View>
        ) : (
          <View style={styles.storesList}>
            {storeRelationships.map((relationship) => (
              <View key={relationship.id} style={styles.storeCard}>
                <View style={styles.storeIcon}>
                  <Ionicons name="storefront" size={32} color="#007AFF" />
                </View>

                <View style={styles.storeInfo}>
                  <Text style={styles.storeName}>
                    {relationship.store?.name}
                  </Text>
                  <Text style={styles.storeLocation}>
                    {relationship.store?.city}
                  </Text>
                  <Text style={styles.storeType}>
                    {relationship.relationship_type}
                  </Text>
                  {relationship.custom_commission_rate && (
                    <Text style={styles.customRate}>
                      {relationship.custom_commission_rate}% commission
                    </Text>
                  )}
                </View>

                <View
                  style={[
                    styles.storeStatus,
                    relationship.status === 'approved' &&
                      styles.storeStatusApproved,
                  ]}
                >
                  <Text style={styles.storeStatusText}>
                    {relationship.status.toUpperCase()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading dashboard...</Text>
      </View>
    );
  }

  if (!affiliateData) {
    return (
      <View style={styles.noAccessContainer}>
        <Ionicons name="star-outline" size={60} color="#007AFF" />
        <Text style={styles.noAccessTitle}>Become an Affiliate</Text>
        <Text style={styles.noAccessText}>
          Earn commissions by promoting InStore Shop
        </Text>
        <TouchableOpacity style={styles.joinButton}>
          <Text style={styles.joinButtonText}>Join Affiliate Program</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Affiliate Dashboard</Text>
          <View style={styles.tierBadgeContainer}>
            <Ionicons name="trophy" size={16} color="#FFD700" />
            <Text style={styles.tierText}>
              {affiliateData.tier.toUpperCase()} TIER
            </Text>
          </View>
        </View>
        <TouchableOpacity>
          <Ionicons name="settings-outline" size={24} color="#000" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabs}
      >
        {[
          { id: 'overview', icon: 'grid', label: 'Overview' },
          { id: 'referrals', icon: 'people', label: 'Referrals' },
          { id: 'earnings', icon: 'cash', label: 'Earnings' },
          { id: 'stores', icon: 'storefront', label: 'Stores' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tab, activeTab === tab.id && styles.tabActive]}
            onPress={() => setActiveTab(tab.id as Tab)}
          >
            <Ionicons
              name={tab.icon as any}
              size={20}
              color={activeTab === tab.id ? '#007AFF' : '#666'}
            />
            <Text
              style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      {activeTab === 'overview' && renderOverview()}
      {activeTab === 'referrals' && renderReferrals()}
      {activeTab === 'earnings' && renderEarnings()}
      {activeTab === 'stores' && renderStores()}

      {/* Modals */}
      <PayoutModal />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noAccessContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  noAccessTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 16,
    marginBottom: 8,
  },
  noAccessText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
  },
  joinButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  joinButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  tierBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  tierText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFD700',
  },
  tabs: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  tabTextActive: {
    color: '#007AFF',
  },
  tabContent: {
    flex: 1,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  statusBanner: {
    backgroundColor: '#FFF3E0',
    borderRadius: 16,
    padding: 24,
    margin: 16,
    alignItems: 'center',
  },
  statusIconContainer: {
    marginBottom: 16,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
    textAlign: 'center',
  },
  statusText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 12,
  },
  statusNote: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
  reapplyButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  reapplyText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  codeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  codeDisplay: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  codeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    letterSpacing: 1,
  },
  codeText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#007AFF',
    letterSpacing: 4,
    marginTop: 8,
  },
  codeActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  codeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E3F2FD',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  codeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  qrSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  qrLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  qrContainer: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
  },
  saveQRButton: {
    flexDirection: 'row',
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    alignItems: 'center',
  },
  saveQRText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  earningsCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  earningsLabel: {
    fontSize: 16,
    color: '#666',
  },
  earningsValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  tierBadge: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFD700',
    textTransform: 'uppercase',
  },
  payoutButton: {
    flexDirection: 'row',
    backgroundColor: '#34C759',
    padding: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  payoutButtonDisabled: {
    backgroundColor: '#ccc',
  },
  payoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  payoutNote: {
    textAlign: 'center',
    color: '#666',
    fontSize: 12,
    marginTop: 8,
  },
  payoutCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  payoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  payoutAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  payoutStatus: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FFF3E0',
  },
  payoutStatusCompleted: {
    backgroundColor: '#E8F5E9',
  },
  payoutStatusProcessing: {
    backgroundColor: '#E3F2FD',
  },
  payoutStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
  },
  payoutDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  payoutMethod: {
    fontSize: 12,
    color: '#999',
    textTransform: 'capitalize',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
    marginBottom: 24,
  },
  shareButton: {
    flexDirection: 'row',
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    alignItems: 'center',
  },
  shareButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  referralsList: {
    gap: 12,
  },
  referralCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  referralAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  referralInfo: {
    flex: 1,
  },
  referralName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  referralEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  referralStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 4,
  },
  referralStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  referralStatText: {
    fontSize: 12,
    color: '#666',
  },
  referralDate: {
    fontSize: 11,
    color: '#999',
  },
  referralStatus: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    height: 24,
  },
  referralStatusActive: {
    backgroundColor: '#E8F5E9',
  },
  referralStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
  },
  earningSummary: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  commissionsList: {
    gap: 12,
  },
  commissionCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  commissionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commissionInfo: {
    flex: 1,
  },
  commissionAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#34C759',
    marginBottom: 4,
  },
  commissionDetails: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  commissionCustomer: {
    fontSize: 13,
    color: '#999',
    marginBottom: 2,
  },
  commissionDate: {
    fontSize: 12,
    color: '#999',
  },
  commissionStatus: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    height: 24,
  },
  commissionStatusPaid: {
    backgroundColor: '#E8F5E9',
  },
  commissionStatusApproved: {
    backgroundColor: '#E3F2FD',
  },
  commissionStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
  },
  storesList: {
    gap: 12,
  },
  storeCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  storeIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  storeInfo: {
    flex: 1,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  storeLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  storeType: {
    fontSize: 12,
    color: '#999',
    textTransform: 'capitalize',
  },
  customRate: {
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
    marginTop: 4,
  },
  storeStatus: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    height: 24,
  },
  storeStatusApproved: {
    backgroundColor: '#E8F5E9',
  },
  storeStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  balanceCard: {
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  balanceLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#34C759',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 8,
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginBottom: 16,
  },
  methodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  methodCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  methodCardActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  methodName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  methodNameActive: {
    color: '#007AFF',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#FFF9E6',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  requestButton: {
    backgroundColor: '#34C759',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  requestButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});