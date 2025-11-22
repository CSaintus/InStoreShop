// src/screens/main/ProfileScreen.tsx - SAFE VERSION (works without DB setup)
import { useState, useEffect } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  SectionList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../stores/auth.store';
import { supabase } from '../../lib/supabase';

interface Order {
  id: string;
  order_number: string;
  store_name: string;
  total: number;
  created_at: string;
  status: string;
  item_count: number;
}

interface TaxDocument {
  id: string;
  document_type: string;
  tax_year: number;
  file_name: string;
  created_at: string;
  is_verified: boolean;
}

export const ProfileScreen = () => {
  const { user, signOut } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [taxDocuments, setTaxDocuments] = useState<TaxDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'orders' | 'tax'>('orders');
  const [orderGrouping, setOrderGrouping] = useState<'date' | 'store'>('date');
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // Check if tables exist first
      const { error: checkError } = await supabase
        .from('orders')
        .select('id')
        .limit(1);

      if (checkError) {
        console.log('Database not set up yet:', checkError);
        setDbReady(false);
        setLoading(false);
        return;
      }

      setDbReady(true);

      // Load orders - try view first, fall back to table
      let ordersData = null;
      const { data: viewData, error: viewError } = await supabase
        .from('order_history')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (viewError) {
        // View doesn't exist, query tables directly
        const { data: tableData, error: tableError } = await supabase
          .from('orders')
          .select(`
            *,
            stores:store_id (name, address, city)
          `)
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false });

        if (!tableError && tableData) {
          ordersData = tableData.map((order: any) => ({
            ...order,
            store_name: order.stores?.name || 'Unknown Store',
            store_address: order.stores?.address,
            store_city: order.stores?.city,
            item_count: 0, // Will be populated if needed
          }));
        }
      } else {
        ordersData = viewData;
      }

      setOrders(ordersData || []);

      // Load tax documents
      const { data: docsData, error: docsError } = await supabase
        .from('tax_documents')
        .select('*')
        .eq('user_id', user?.id)
        .order('tax_year', { ascending: false });

      if (!docsError) {
        setTaxDocuments(docsData || []);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const groupOrdersByDate = () => {
    const grouped: { [key: string]: Order[] } = {};
    
    orders.forEach((order) => {
      const date = new Date(order.created_at);
      const key = date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long' 
      });
      
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(order);
    });

    return Object.entries(grouped).map(([title, data]) => ({ title, data }));
  };

  const groupOrdersByStore = () => {
    const grouped: { [key: string]: Order[] } = {};
    
    orders.forEach((order) => {
      const key = order.store_name || 'Unknown Store';
      
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(order);
    });

    return Object.entries(grouped).map(([title, data]) => ({ 
      title, 
      data: data.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ) 
    }));
  };

  const renderOrderItem = ({ item }: { item: Order }) => (
    <TouchableOpacity style={styles.orderItem}>
      <View style={styles.orderHeader}>
        <View>
          <Text style={styles.orderNumber}>{item.order_number}</Text>
          <Text style={styles.orderStore}>{item.store_name}</Text>
        </View>
        <View style={styles.orderStatusBadge}>
          <Text style={styles.orderStatusText}>
            {item.status.toUpperCase()}
          </Text>
        </View>
      </View>
      
      <View style={styles.orderDetails}>
        <View style={styles.orderDetailRow}>
          <Ionicons name="calendar-outline" size={16} color="#666" />
          <Text style={styles.orderDetailText}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.orderDetailRow}>
          <Ionicons name="cube-outline" size={16} color="#666" />
          <Text style={styles.orderDetailText}>
            {item.item_count} {item.item_count === 1 ? 'item' : 'items'}
          </Text>
        </View>
      </View>

      <View style={styles.orderFooter}>
        <Text style={styles.orderTotal}>${item.total.toFixed(2)}</Text>
        <TouchableOpacity>
          <Ionicons name="chevron-forward" size={20} color="#007AFF" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const renderTaxDocument = ({ item }: { item: TaxDocument }) => (
    <TouchableOpacity style={styles.taxDocItem}>
      <View style={styles.docIconContainer}>
        <Ionicons 
          name="document-text" 
          size={32} 
          color={item.is_verified ? '#34C759' : '#007AFF'} 
        />
      </View>
      
      <View style={styles.docDetails}>
        <Text style={styles.docName}>{item.file_name}</Text>
        <Text style={styles.docType}>
          {item.document_type.toUpperCase()} - {item.tax_year}
        </Text>
        <Text style={styles.docDate}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </View>

      {item.is_verified && (
        <View style={styles.verifiedBadge}>
          <Ionicons name="checkmark-circle" size={20} color="#34C759" />
        </View>
      )}

      <TouchableOpacity style={styles.downloadButton}>
        <Ionicons name="download-outline" size={24} color="#007AFF" />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderSectionHeader = ({ section }: any) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionHeaderText}>{section.title}</Text>
      <Text style={styles.sectionHeaderCount}>
        {section.data.length} {section.data.length === 1 ? 'order' : 'orders'}
      </Text>
    </View>
  );

  // Show setup message if database not ready
  if (!loading && !dbReady) {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={48} color="#007AFF" />
          </View>
          <Text style={styles.name}>{user?.full_name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>

        <View style={styles.setupContainer}>
          <Ionicons name="construct-outline" size={60} color="#007AFF" />
          <Text style={styles.setupTitle}>Setup Required</Text>
          <Text style={styles.setupText}>
            The orders and tax documents features require database setup.
          </Text>
          <Text style={styles.setupInstructions}>
            Please run the SQL schema:
            {'\n\n'}
            1. Go to Supabase SQL Editor
            {'\n'}
            2. Run orders-tax-schema.sql
            {'\n'}
            3. Restart the app
          </Text>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={loadData}
          >
            <Ionicons name="refresh" size={20} color="#fff" />
            <Text style={styles.refreshButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Account</Text>
          
          <TouchableOpacity style={styles.menuItem}>
            <Ionicons name="card-outline" size={24} color="#007AFF" />
            <Text style={styles.menuText}>Payment Methods</Text>
            <Ionicons name="chevron-forward" size={24} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <Ionicons name="settings-outline" size={24} color="#007AFF" />
            <Text style={styles.menuText}>Settings</Text>
            <Ionicons name="chevron-forward" size={24} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.menuItem, styles.logoutItem]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
            <Text style={[styles.menuText, styles.logoutText]}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Profile Header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={48} color="#007AFF" />
        </View>
        <Text style={styles.name}>{user?.full_name}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      {/* Tab Selector */}
      <View style={styles.tabSelector}>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'orders' && styles.tabActive]}
          onPress={() => setSelectedTab('orders')}
        >
          <Ionicons 
            name="receipt-outline" 
            size={20} 
            color={selectedTab === 'orders' ? '#007AFF' : '#666'} 
          />
          <Text style={[
            styles.tabText, 
            selectedTab === 'orders' && styles.tabTextActive
          ]}>
            Order History
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, selectedTab === 'tax' && styles.tabActive]}
          onPress={() => setSelectedTab('tax')}
        >
          <Ionicons 
            name="document-text-outline" 
            size={20} 
            color={selectedTab === 'tax' ? '#007AFF' : '#666'} 
          />
          <Text style={[
            styles.tabText, 
            selectedTab === 'tax' && styles.tabTextActive
          ]}>
            Tax Documents
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      ) : selectedTab === 'orders' ? (
        <View>
          {/* Order Grouping Selector */}
          <View style={styles.groupingSelector}>
            <Text style={styles.groupingLabel}>Group by:</Text>
            <TouchableOpacity
              style={[
                styles.groupingButton,
                orderGrouping === 'date' && styles.groupingButtonActive,
              ]}
              onPress={() => setOrderGrouping('date')}
            >
              <Ionicons 
                name="calendar-outline" 
                size={16} 
                color={orderGrouping === 'date' ? '#fff' : '#007AFF'} 
              />
              <Text style={[
                styles.groupingButtonText,
                orderGrouping === 'date' && styles.groupingButtonTextActive,
              ]}>
                Date
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.groupingButton,
                orderGrouping === 'store' && styles.groupingButtonActive,
              ]}
              onPress={() => setOrderGrouping('store')}
            >
              <Ionicons 
                name="storefront-outline" 
                size={16} 
                color={orderGrouping === 'store' ? '#fff' : '#007AFF'} 
              />
              <Text style={[
                styles.groupingButtonText,
                orderGrouping === 'store' && styles.groupingButtonTextActive,
              ]}>
                Store
              </Text>
            </TouchableOpacity>
          </View>

          {/* Orders List */}
          {orders.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={60} color="#ccc" />
              <Text style={styles.emptyStateText}>No orders yet</Text>
            </View>
          ) : (
            <SectionList
              sections={orderGrouping === 'date' ? groupOrdersByDate() : groupOrdersByStore()}
              keyExtractor={(item) => item.id}
              renderItem={renderOrderItem}
              renderSectionHeader={renderSectionHeader}
              scrollEnabled={false}
              contentContainerStyle={styles.ordersList}
            />
          )}
        </View>
      ) : (
        <View>
          {/* Tax Documents List */}
          {taxDocuments.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={60} color="#ccc" />
              <Text style={styles.emptyStateText}>No tax documents</Text>
              <TouchableOpacity style={styles.uploadButton}>
                <Ionicons name="cloud-upload-outline" size={20} color="#007AFF" />
                <Text style={styles.uploadButtonText}>Upload Document</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.taxDocsList}>
              {taxDocuments.map((doc) => (
                <View key={doc.id}>
                  {renderTaxDocument({ item: doc })}
                </View>
              ))}
              
              <TouchableOpacity style={styles.uploadButton}>
                <Ionicons name="cloud-upload-outline" size={20} color="#007AFF" />
                <Text style={styles.uploadButtonText}>Upload New Document</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Account Settings */}
      <View style={styles.menuSection}>
        <Text style={styles.menuSectionTitle}>Account</Text>
        
        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="card-outline" size={24} color="#007AFF" />
          <Text style={styles.menuText}>Payment Methods</Text>
          <Ionicons name="chevron-forward" size={24} color="#999" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="settings-outline" size={24} color="#007AFF" />
          <Text style={styles.menuText}>Settings</Text>
          <Ionicons name="chevron-forward" size={24} color="#999" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.menuItem, styles.logoutItem]}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
          <Text style={[styles.menuText, styles.logoutText]}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  profileHeader: {
    backgroundColor: '#fff',
    padding: 32,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: '#666',
  },
  setupContainer: {
    padding: 32,
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
  },
  setupTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 16,
    marginBottom: 12,
  },
  setupText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
  },
  setupInstructions: {
    fontSize: 14,
    color: '#666',
    textAlign: 'left',
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 8,
    fontFamily: 'monospace',
    marginBottom: 24,
  },
  refreshButton: {
    flexDirection: 'row',
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    alignItems: 'center',
  },
  refreshButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  tabSelector: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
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
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  groupingSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    gap: 12,
  },
  groupingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  groupingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#007AFF',
    gap: 6,
  },
  groupingButtonActive: {
    backgroundColor: '#007AFF',
  },
  groupingButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  groupingButtonTextActive: {
    color: '#fff',
  },
  ordersList: {
    paddingBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 12,
    paddingHorizontal: 16,
  },
  sectionHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  sectionHeaderCount: {
    fontSize: 14,
    color: '#666',
  },
  orderItem: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  orderStore: {
    fontSize: 14,
    color: '#666',
  },
  orderStatusBadge: {
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  orderStatusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  orderDetails: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  orderDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderDetailText: {
    fontSize: 14,
    color: '#666',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  orderTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#007AFF',
  },
  taxDocsList: {
    padding: 16,
  },
  taxDocItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  docIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  docDetails: {
    flex: 1,
  },
  docName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  docType: {
    fontSize: 14,
    color: '#007AFF',
    marginBottom: 2,
  },
  docDate: {
    fontSize: 12,
    color: '#999',
  },
  verifiedBadge: {
    marginRight: 8,
  },
  downloadButton: {
    padding: 8,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    gap: 8,
  },
  uploadButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
    marginBottom: 24,
  },
  menuSection: {
    backgroundColor: '#fff',
    marginTop: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 32,
  },
  menuSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#666',
    padding: 16,
    paddingBottom: 8,
    textTransform: 'uppercase',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  menuText: {
    flex: 1,
    fontSize: 16,
    marginLeft: 16,
    color: '#000',
  },
  logoutItem: {
    borderBottomWidth: 0,
  },
  logoutText: {
    color: '#FF3B30',
  },
});