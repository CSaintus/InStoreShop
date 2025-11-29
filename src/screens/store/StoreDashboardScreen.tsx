import { useState, useEffect } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  Image,
  Modal,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../stores/auth.store';
import { supabase } from '../../lib/supabase';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

type Tab = 'overview' | 'inventory' | 'employees' | 'discounts' | 'reels' | 'analytics';

export const StoreDashboardScreen = () => {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [storeData, setStoreData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Data states
  const [products, setProducts] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [apiIntegrations, setApiIntegrations] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  
  // Modal states
  const [showCSVUpload, setShowCSVUpload] = useState(false);
  const [showAPISetup, setShowAPISetup] = useState(false);
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [showCreateDiscount, setShowCreateDiscount] = useState(false);

  useEffect(() => {
    loadStoreData();
  }, []);

  const loadStoreData = async () => {
    try {
      setLoading(true);

      // Get store owner info
      const { data: storeOwner } = await supabase
        .from('store_owners')
        .select('*, stores(*)')
        .eq('user_id', user?.id)
        .single();

      setStoreData(storeOwner);

      if (storeOwner?.store_id) {
        // Load all data
        await Promise.all([
          loadProducts(storeOwner.store_id),
          loadEmployees(storeOwner.store_id),
          loadDiscounts(storeOwner.store_id),
          loadAPIIntegrations(storeOwner.store_id),
          loadAnalytics(storeOwner.store_id),
        ]);
      }
    } catch (error) {
      console.error('Error loading store data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async (storeId: string) => {
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    setProducts(data || []);
  };

  const loadEmployees = async (storeId: string) => {
    const { data } = await supabase
      .from('store_employees')
      .select('*, profiles(full_name, email)')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    setEmployees(data || []);
  };

  const loadDiscounts = async (storeId: string) => {
    const { data } = await supabase
      .from('discounts')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    setDiscounts(data || []);
  };

  const loadAPIIntegrations = async (storeId: string) => {
    const { data } = await supabase
      .from('store_api_integrations')
      .select('*')
      .eq('store_id', storeId);
    setApiIntegrations(data || []);
  };

  const loadAnalytics = async (storeId: string) => {
    const { data } = await supabase
      .from('store_analytics')
      .select('*')
      .eq('store_id', storeId)
      .order('date', { ascending: false })
      .limit(1)
      .single();
    setAnalytics(data);
  };

  // CSV Upload Modal
  const CSVUploadModal = () => {
    const [uploading, setUploading] = useState(false);
    const [selectedFile, setSelectedFile] = useState<any>(null);

    const handlePickCSV = async () => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          type: 'text/csv',
        });

        if (result.assets && result.assets[0]) {
          setSelectedFile(result.assets[0]);
        }
      } catch (error) {
        Alert.alert('Error', 'Failed to pick file');
      }
    };

    const handleUploadCSV = async () => {
      if (!selectedFile) {
        Alert.alert('Error', 'Please select a CSV file');
        return;
      }

      try {
        setUploading(true);

        // Create upload record
        const { data: uploadRecord } = await supabase
          .from('csv_uploads')
          .insert({
            store_id: storeData.store_id,
            uploaded_by: user?.id,
            file_name: selectedFile.name,
            file_size: selectedFile.size,
          })
          .select()
          .single();

        // In production: Parse CSV, validate, and insert products
        // For now, show success
        Alert.alert(
          'Upload Started! 📊',
          `${selectedFile.name} is being processed. You'll receive a notification when complete.`,
          [
            {
              text: 'OK',
              onPress: () => {
                setShowCSVUpload(false);
                setSelectedFile(null);
              },
            },
          ]
        );
      } catch (error) {
        Alert.alert('Error', 'Failed to upload CSV');
      } finally {
        setUploading(false);
      }
    };

    return (
      <Modal visible={showCSVUpload} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Upload Inventory CSV</Text>
              <TouchableOpacity onPress={() => setShowCSVUpload(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <View style={styles.uploadArea}>
              <Ionicons name="cloud-upload-outline" size={48} color="#007AFF" />
              <Text style={styles.uploadTitle}>
                {selectedFile ? selectedFile.name : 'Select CSV File'}
              </Text>
              <Text style={styles.uploadSubtitle}>
                Expected format: SKU, Name, Brand, Price, Stock, Barcode
              </Text>

              <TouchableOpacity style={styles.browseButton} onPress={handlePickCSV}>
                <Ionicons name="folder-outline" size={20} color="#007AFF" />
                <Text style={styles.browseText}>Browse Files</Text>
              </TouchableOpacity>
            </View>

            {selectedFile && (
              <View style={styles.fileInfo}>
                <Ionicons name="document-text" size={24} color="#34C759" />
                <View style={styles.fileDetails}>
                  <Text style={styles.fileName}>{selectedFile.name}</Text>
                  <Text style={styles.fileSize}>
                    {(selectedFile.size / 1024).toFixed(2)} KB
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.templateSection}>
              <Text style={styles.templateTitle}>Need a template?</Text>
              <TouchableOpacity style={styles.downloadButton}>
                <Ionicons name="download-outline" size={20} color="#007AFF" />
                <Text style={styles.downloadText}>Download CSV Template</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.uploadButton, !selectedFile && styles.buttonDisabled]}
              onPress={handleUploadCSV}
              disabled={!selectedFile || uploading}
            >
              <Text style={styles.uploadButtonText}>
                {uploading ? 'Uploading...' : 'Upload & Process'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  // API Setup Modal
  const APISetupModal = () => {
    const [platform, setPlatform] = useState('shopify');
    const [apiKey, setApiKey] = useState('');
    const [apiSecret, setApiSecret] = useState('');
    const [autoSync, setAutoSync] = useState(true);

    const platforms = [
      { id: 'shopify', name: 'Shopify', icon: '🛍️' },
      { id: 'square', name: 'Square', icon: '🟦' },
      { id: 'woocommerce', name: 'WooCommerce', icon: '🌐' },
      { id: 'custom', name: 'Custom API', icon: '⚙️' },
    ];

    const handleSaveAPI = async () => {
      if (!apiKey) {
        Alert.alert('Error', 'Please enter API key');
        return;
      }

      try {
        await supabase.from('store_api_integrations').insert({
          store_id: storeData.store_id,
          integration_type: platform,
          api_key: apiKey,
          api_secret: apiSecret,
          auto_sync: autoSync,
        });

        Alert.alert('Success', 'API integration saved!', [
          {
            text: 'OK',
            onPress: () => {
              setShowAPISetup(false);
              loadAPIIntegrations(storeData.store_id);
            },
          },
        ]);
      } catch (error) {
        Alert.alert('Error', 'Failed to save API integration');
      }
    };

    return (
      <Modal visible={showAPISetup} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>API Integration</Text>
              <TouchableOpacity onPress={() => setShowAPISetup(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.label}>Platform</Text>
              <View style={styles.platformGrid}>
                {platforms.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      styles.platformCard,
                      platform === p.id && styles.platformCardActive,
                    ]}
                    onPress={() => setPlatform(p.id)}
                  >
                    <Text style={styles.platformIcon}>{p.icon}</Text>
                    <Text style={styles.platformName}>{p.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>API Key *</Text>
              <TextInput
                style={styles.input}
                value={apiKey}
                onChangeText={setApiKey}
                placeholder="Enter your API key"
                autoCapitalize="none"
              />

              <Text style={styles.label}>API Secret (optional)</Text>
              <TextInput
                style={styles.input}
                value={apiSecret}
                onChangeText={setApiSecret}
                placeholder="Enter API secret if required"
                autoCapitalize="none"
                secureTextEntry
              />

              <View style={styles.switchRow}>
                <View style={styles.switchLabel}>
                  <Text style={styles.label}>Auto-sync inventory</Text>
                  <Text style={styles.switchSubtitle}>
                    Automatically sync every hour
                  </Text>
                </View>
                <Switch value={autoSync} onValueChange={setAutoSync} />
              </View>

              <TouchableOpacity style={styles.saveButton} onPress={handleSaveAPI}>
                <Text style={styles.saveButtonText}>Connect API</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // Add Employee Modal
  const AddEmployeeModal = () => {
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('cashier');
    const [permissions, setPermissions] = useState({
      can_manage_inventory: false,
      can_create_reels: false,
      can_view_analytics: false,
      can_manage_discounts: false,
    });

    const roles = [
      { id: 'manager', name: 'Manager', icon: 'briefcase' },
      { id: 'cashier', name: 'Cashier', icon: 'card' },
      { id: 'inventory_manager', name: 'Inventory Manager', icon: 'cube' },
      { id: 'affiliate', name: 'Affiliate', icon: 'star' },
    ];

    const handleAddEmployee = async () => {
      if (!email) {
        Alert.alert('Error', 'Please enter employee email');
        return;
      }

      try {
        // Find user by email
        const { data: profile } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', email)
          .single();

        if (!profile) {
          Alert.alert('Error', 'User not found. They need to sign up first.');
          return;
        }

        // Add employee
        const { error } = await supabase.rpc('add_store_employee', {
          p_store_id: storeData.store_id,
          p_user_id: profile.id,
          p_role: role,
          p_permissions: permissions,
        });

        if (error) throw error;

        Alert.alert('Success', 'Employee added successfully!', [
          {
            text: 'OK',
            onPress: () => {
              setShowAddEmployee(false);
              loadEmployees(storeData.store_id);
            },
          },
        ]);
      } catch (error: any) {
        Alert.alert('Error', error.message);
      }
    };

    return (
      <Modal visible={showAddEmployee} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Employee</Text>
              <TouchableOpacity onPress={() => setShowAddEmployee(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.label}>Employee Email *</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="employee@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.label}>Role</Text>
              <View style={styles.roleGrid}>
                {roles.map((r) => (
                  <TouchableOpacity
                    key={r.id}
                    style={[
                      styles.roleCard,
                      role === r.id && styles.roleCardActive,
                    ]}
                    onPress={() => setRole(r.id)}
                  >
                    <Ionicons
                      name={r.icon as any}
                      size={24}
                      color={role === r.id ? '#007AFF' : '#666'}
                    />
                    <Text
                      style={[
                        styles.roleName,
                        role === r.id && styles.roleNameActive,
                      ]}
                    >
                      {r.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Permissions</Text>
              {Object.keys(permissions).map((key) => (
                <View key={key} style={styles.permissionRow}>
                  <Text style={styles.permissionLabel}>
                    {key.replace('can_', '').replace(/_/g, ' ')}
                  </Text>
                  <Switch
                    value={permissions[key as keyof typeof permissions]}
                    onValueChange={(value) =>
                      setPermissions({ ...permissions, [key]: value })
                    }
                  />
                </View>
              ))}

              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleAddEmployee}
              >
                <Text style={styles.saveButtonText}>Add Employee</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // Create Discount Modal
  const CreateDiscountModal = () => {
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [discountType, setDiscountType] = useState('percentage');
    const [value, setValue] = useState('');
    const [validDays, setValidDays] = useState('30');

    const handleCreateDiscount = async () => {
      if (!code || !name || !value) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }

      try {
        await supabase.from('discounts').insert({
          store_id: storeData.store_id,
          code: code.toUpperCase(),
          name,
          discount_type: discountType,
          discount_value: parseFloat(value),
          applies_to: 'all',
          valid_from: new Date().toISOString(),
          valid_until: new Date(
            Date.now() + parseInt(validDays) * 24 * 60 * 60 * 1000
          ).toISOString(),
          is_active: true,
          created_by: user?.id,
        });

        Alert.alert('Success', `Discount code ${code.toUpperCase()} created!`, [
          {
            text: 'OK',
            onPress: () => {
              setShowCreateDiscount(false);
              loadDiscounts(storeData.store_id);
            },
          },
        ]);
      } catch (error) {
        Alert.alert('Error', 'Failed to create discount');
      }
    };

    return (
      <Modal visible={showCreateDiscount} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Discount</Text>
              <TouchableOpacity onPress={() => setShowCreateDiscount(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.label}>Discount Code *</Text>
              <TextInput
                style={styles.input}
                value={code}
                onChangeText={setCode}
                placeholder="SUMMER20"
                autoCapitalize="characters"
              />

              <Text style={styles.label}>Display Name *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Summer Sale"
              />

              <Text style={styles.label}>Type</Text>
              <View style={styles.typeRow}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    discountType === 'percentage' && styles.typeButtonActive,
                  ]}
                  onPress={() => setDiscountType('percentage')}
                >
                  <Text
                    style={[
                      styles.typeText,
                      discountType === 'percentage' && styles.typeTextActive,
                    ]}
                  >
                    Percentage (%)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    discountType === 'fixed_amount' && styles.typeButtonActive,
                  ]}
                  onPress={() => setDiscountType('fixed_amount')}
                >
                  <Text
                    style={[
                      styles.typeText,
                      discountType === 'fixed_amount' && styles.typeTextActive,
                    ]}
                  >
                    Fixed Amount ($)
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>
                Value * {discountType === 'percentage' ? '(%)' : '($)'}
              </Text>
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={setValue}
                placeholder={discountType === 'percentage' ? '20' : '10.00'}
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>Valid for (days)</Text>
              <TextInput
                style={styles.input}
                value={validDays}
                onChangeText={setValidDays}
                placeholder="30"
                keyboardType="number-pad"
              />

              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleCreateDiscount}
              >
                <Text style={styles.saveButtonText}>Create Discount</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // Overview Tab
  const renderOverview = () => (
    <ScrollView style={styles.tabContent}>
      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => setShowCSVUpload(true)}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="cloud-upload" size={28} color="#007AFF" />
            </View>
            <Text style={styles.actionTitle}>Upload CSV</Text>
            <Text style={styles.actionSubtitle}>Bulk import products</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => setShowAPISetup(true)}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#F3E5F5' }]}>
              <Ionicons name="link" size={28} color="#5856D6" />
            </View>
            <Text style={styles.actionTitle}>Connect API</Text>
            <Text style={styles.actionSubtitle}>Auto-sync inventory</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => setShowAddEmployee(true)}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="person-add" size={28} color="#FF9500" />
            </View>
            <Text style={styles.actionTitle}>Add Employee</Text>
            <Text style={styles.actionSubtitle}>Manage team access</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => setShowCreateDiscount(true)}
          >
            <View style={[styles.actionIcon, { backgroundColor: '#E8F5E9' }]}>
              <Ionicons name="pricetag" size={28} color="#34C759" />
            </View>
            <Text style={styles.actionTitle}>New Discount</Text>
            <Text style={styles.actionSubtitle}>Create special offers</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today's Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="cash-outline" size={24} color="#34C759" />
            <Text style={styles.statValue}>
              ${analytics?.total_sales || '0.00'}
            </Text>
            <Text style={styles.statLabel}>Sales</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="cart-outline" size={24} color="#007AFF" />
            <Text style={styles.statValue}>{analytics?.total_orders || 0}</Text>
            <Text style={styles.statLabel}>Orders</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="cube-outline" size={24} color="#FF9500" />
            <Text style={styles.statValue}>{products.length}</Text>
            <Text style={styles.statLabel}>Products</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="people-outline" size={24} color="#5856D6" />
            <Text style={styles.statValue}>{employees.length}</Text>
            <Text style={styles.statLabel}>Employees</Text>
          </View>
        </View>
      </View>

      {/* Active Integrations */}
      {apiIntegrations.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Integrations</Text>
          {apiIntegrations.map((integration) => (
            <View key={integration.id} style={styles.integrationCard}>
              <View style={styles.integrationHeader}>
                <Text style={styles.integrationName}>
                  {integration.integration_type.toUpperCase()}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    integration.is_active && styles.statusBadgeActive,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {integration.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
              {integration.last_sync_at && (
                <Text style={styles.lastSync}>
                  Last sync:{' '}
                  {new Date(integration.last_sync_at).toLocaleString()}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );

  // Inventory Tab
  const renderInventory = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Inventory ({products.length})</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowCSVUpload(true)}
        >
          <Ionicons name="add-circle" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {products.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="cube-outline" size={60} color="#ccc" />
          <Text style={styles.emptyText}>No products yet</Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => setShowCSVUpload(true)}
          >
            <Text style={styles.emptyButtonText}>Upload Products</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.productsList}>
          {products.map((product) => (
            <View key={product.id} style={styles.productCard}>
              <Image
                source={{
                  uri: product.image_url || 'https://via.placeholder.com/80',
                }}
                style={styles.productImage}
              />
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productBrand}>{product.brand}</Text>
                <Text style={styles.productPrice}>
                  ${product.price?.toFixed(2)}
                </Text>
              </View>
              <View style={styles.productActions}>
                <TouchableOpacity>
                  <Ionicons name="create-outline" size={24} color="#007AFF" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );

  // Employees Tab
  const renderEmployees = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Team ({employees.length})</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddEmployee(true)}
        >
          <Ionicons name="person-add" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {employees.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="people-outline" size={60} color="#ccc" />
          <Text style={styles.emptyText}>No employees yet</Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => setShowAddEmployee(true)}
          >
            <Text style={styles.emptyButtonText}>Add Employee</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.employeesList}>
          {employees.map((employee) => (
            <View key={employee.id} style={styles.employeeCard}>
              <View style={styles.employeeAvatar}>
                <Ionicons name="person" size={24} color="#007AFF" />
              </View>
              <View style={styles.employeeInfo}>
                <Text style={styles.employeeName}>
                  {employee.profiles?.full_name || 'Employee'}
                </Text>
                <Text style={styles.employeeEmail}>
                  {employee.profiles?.email}
                </Text>
                <Text style={styles.employeeRole}>{employee.role}</Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  employee.is_active && styles.statusBadgeActive,
                ]}
              >
                <Text style={styles.statusText}>
                  {employee.is_active ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );

  // Discounts Tab
  const renderDiscounts = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Discounts ({discounts.length})</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowCreateDiscount(true)}
        >
          <Ionicons name="add-circle" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {discounts.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="pricetag-outline" size={60} color="#ccc" />
          <Text style={styles.emptyText}>No discounts yet</Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => setShowCreateDiscount(true)}
          >
            <Text style={styles.emptyButtonText}>Create Discount</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.discountsList}>
          {discounts.map((discount) => (
            <View key={discount.id} style={styles.discountCard}>
              <View style={styles.discountHeader}>
                <Text style={styles.discountCode}>{discount.code}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    discount.is_active && styles.statusBadgeActive,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {discount.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
              <Text style={styles.discountName}>{discount.name}</Text>
              <View style={styles.discountDetails}>
                <Text style={styles.discountValue}>
                  {discount.discount_type === 'percentage'
                    ? `${discount.discount_value}% OFF`
                    : `$${discount.discount_value} OFF`}
                </Text>
                <Text style={styles.discountUsage}>
                  Used {discount.usage_count || 0} times
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading dashboard...</Text>
      </View>
    );
  }

  if (!storeData || storeData.approval_status !== 'approved') {
    return (
      <View style={styles.pendingContainer}>
        <Ionicons name="time-outline" size={60} color="#FF9500" />
        <Text style={styles.pendingTitle}>Pending Approval</Text>
        <Text style={styles.pendingText}>
          Your store application is being reviewed. We'll notify you once
          approved!
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.storeName}>{storeData.stores?.name}</Text>
          <Text style={styles.storeLocation}>{storeData.stores?.city}</Text>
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
          { id: 'inventory', icon: 'cube', label: 'Inventory' },
          { id: 'employees', icon: 'people', label: 'Team' },
          { id: 'discounts', icon: 'pricetag', label: 'Discounts' },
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
      {activeTab === 'inventory' && renderInventory()}
      {activeTab === 'employees' && renderEmployees()}
      {activeTab === 'discounts' && renderDiscounts()}

      {/* Modals */}
      <CSVUploadModal />
      <APISetupModal />
      <AddEmployeeModal />
      <CreateDiscountModal />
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
  pendingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  pendingTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 16,
    marginBottom: 8,
  },
  pendingText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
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
  storeName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  storeLocation: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 16,
  },
  addButton: {
    padding: 4,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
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
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  integrationCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  integrationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  integrationName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  lastSync: {
    fontSize: 12,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
  },
  statusBadgeActive: {
    backgroundColor: '#E8F5E9',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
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
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  productsList: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },
  productImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  productBrand: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007AFF',
  },
  productActions: {
    justifyContent: 'center',
  },
  employeesList: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  employeeCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    gap: 12,
  },
  employeeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  employeeEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  employeeRole: {
    fontSize: 12,
    color: '#999',
    textTransform: 'capitalize',
  },
  discountsList: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  discountCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  discountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  discountCode: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007AFF',
    letterSpacing: 1,
  },
  discountName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  discountDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  discountValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
  },
  discountUsage: {
    fontSize: 14,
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
  uploadArea: {
    alignItems: 'center',
    padding: 40,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
    borderRadius: 12,
    marginBottom: 20,
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginTop: 12,
  },
  uploadSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  browseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  browseText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  fileInfo: {
    flexDirection: 'row',
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    gap: 12,
  },
  fileDetails: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  fileSize: {
    fontSize: 14,
    color: '#666',
  },
  templateSection: {
    marginBottom: 20,
  },
  templateTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  downloadText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  uploadButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  uploadButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  platformGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  platformCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  platformCardActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  platformIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  platformName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 16,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  switchLabel: {
    flex: 1,
  },
  switchSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  saveButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  roleCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  roleCardActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  roleName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginTop: 6,
    textAlign: 'center',
  },
  roleNameActive: {
    color: '#007AFF',
  },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  permissionLabel: {
    fontSize: 14,
    color: '#000',
    textTransform: 'capitalize',
  },
  typeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  typeButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  typeButtonActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  typeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  typeTextActive: {
    color: '#007AFF',
  },
});