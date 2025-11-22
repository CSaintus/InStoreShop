// src/screens/main/HomeScreen.tsx - FULLY ENHANCED VERSION
import { useState, useEffect, useRef } from 'react';
import {
  View,
  FlatList,
  Dimensions,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ReelCard } from '../../components/reels/ReelCard';
import { CommentModal } from '../../components/reels/CommentModal';
import { ReviewModal } from '../../components/reels/ReviewModal';
import { supabase } from '../../lib/supabase';
import { ReelWithInteraction } from '../../types/reels.types';
import { useAuthStore } from '../../stores/auth.store';
import { useCartStore } from '../../stores/cart.store';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export const HomeScreen = () => {
  const [reels, setReels] = useState<ReelWithInteraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedReelForComment, setSelectedReelForComment] = useState<ReelWithInteraction | null>(null);
  const [selectedReelForReview, setSelectedReelForReview] = useState<ReelWithInteraction | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const { user } = useAuthStore();
  const { addItem } = useCartStore();
  const navigation = useNavigation();

  useEffect(() => {
    loadReels();
  }, []);

  const loadReels = async () => {
    try {
      setLoading(true);

      // Fetch reels from the view
      const { data: reelsData, error } = await supabase
        .from('reels_with_store')
        .select('*')
        .order('published_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      // Fetch user interactions if logged in
      if (user && reelsData) {
        const reelIds = reelsData.map((r: any) => r.id);
        const { data: interactions } = await supabase
          .from('user_reel_interactions')
          .select('*')
          .eq('user_id', user.id)
          .in('reel_id', reelIds);

        // Merge interactions with reels
        const reelsWithInteractions = reelsData.map((reel: any) => {
          const interaction = interactions?.find((i: any) => i.reel_id === reel.id);
          return {
            ...reel,
            user_liked: interaction?.liked || false,
            user_saved: interaction?.saved || false,
            user_viewed: interaction?.viewed || false,
          };
        });

        setReels(reelsWithInteractions);
      } else {
        setReels(reelsData || []);
      }
    } catch (error) {
      console.error('Error loading reels:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const index = viewableItems[0].index;
      setCurrentIndex(index);

      // Mark as viewed
      if (user && reels[index]) {
        markAsViewed(reels[index].id);
      }
    }
  }).current;

  const markAsViewed = async (reelId: string) => {
    if (!user) return;

    try {
      // Increment view count
      await supabase.rpc('increment_reel_views', { reel_id: reelId });

      // Update user interaction
      await supabase
        .from('user_reel_interactions')
        .upsert({
          user_id: user.id,
          reel_id: reelId,
          viewed: true,
          viewed_at: new Date().toISOString(),
        });
    } catch (error) {
      console.error('Error marking reel as viewed:', error);
    }
  };

  const handleLike = async (reelId: string) => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to like reels');
      return;
    }

    try {
      // Toggle like using database function
      const { data } = await supabase.rpc('toggle_reel_like', {
        p_user_id: user.id,
        p_reel_id: reelId,
      });

      // Update local state
      setReels((prevReels) =>
        prevReels.map((reel) => {
          if (reel.id === reelId) {
            return {
              ...reel,
              user_liked: data,
              likes_count: data ? reel.likes_count + 1 : Math.max(0, reel.likes_count - 1),
            };
          }
          return reel;
        })
      );
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const handleSave = async (reelId: string) => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to save reels');
      return;
    }

    try {
      const reel = reels.find((r) => r.id === reelId);
      const newSavedState = !reel?.user_saved;

      await supabase
        .from('user_reel_interactions')
        .upsert({
          user_id: user.id,
          reel_id: reelId,
          saved: newSavedState,
          saved_at: newSavedState ? new Date().toISOString() : null,
        });

      setReels((prevReels) =>
        prevReels.map((r) =>
          r.id === reelId ? { ...r, user_saved: newSavedState } : r
        )
      );

      if (newSavedState) {
        Alert.alert('Saved', 'Reel saved to your collection!');
      }
    } catch (error) {
      console.error('Error toggling save:', error);
    }
  };

  const handleComment = (reelId: string) => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to comment');
      return;
    }

    const reel = reels.find((r) => r.id === reelId);
    if (reel) {
      setSelectedReelForComment(reel);
    }
  };

  const handleReview = (reelId: string) => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to write a review');
      return;
    }

    const reel = reels.find((r) => r.id === reelId);
    if (reel) {
      setSelectedReelForReview(reel);
    }
  };

  const handleBuyNow = async (reelId: string) => {
    const reel = reels.find((r) => r.id === reelId);
    if (!reel) return;

    // If reel has linked products, add them to cart
    if (reel.product_ids && reel.product_ids.length > 0) {
      try {
        // Fetch products
        const { data: products, error } = await supabase
          .from('products')
          .select('*')
          .in('id', reel.product_ids);

        if (error) throw error;

        if (products && products.length > 0) {
          // Add first product to cart
          await addItem(products[0], 1);
          Alert.alert(
            'Added to Cart',
            `${products[0].name} has been added to your cart!`,
            [
              { text: 'Keep Shopping', style: 'cancel' },
              {
                text: 'View Cart',
                onPress: () => navigation.navigate('Cart' as never),
              },
            ]
          );
        } else {
          Alert.alert('Coming Soon', 'Product linking will be available soon!');
        }
      } catch (error) {
        console.error('Error adding to cart:', error);
        Alert.alert('Error', 'Failed to add item to cart');
      }
    } else {
      // Navigate to scan tab to add products
      Alert.alert(
        'Start Shopping',
        'Use the Scan tab to add products to your cart!',
        [
          { text: 'OK', style: 'cancel' },
          {
            text: 'Go to Scan',
            onPress: () => navigation.navigate('Scan' as never),
          },
        ]
      );
    }
  };

  const handleCommentModalClose = () => {
    setSelectedReelForComment(null);
    // Reload the specific reel to update comment count
    if (selectedReelForComment) {
      loadReels();
    }
  };

  const handleReviewSubmitted = () => {
    // Reload reels to update review stats
    loadReels();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={reels}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <ReelCard
            reel={item}
            isActive={index === currentIndex}
            onLike={() => handleLike(item.id)}
            onSave={() => handleSave(item.id)}
            onComment={() => handleComment(item.id)}
            onReview={() => handleReview(item.id)}
            onBuyNow={() => handleBuyNow(item.id)}
          />
        )}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={SCREEN_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        onViewableItemsChanged={handleViewableItemsChanged}
        viewabilityConfig={{
          itemVisiblePercentThreshold: 50,
        }}
        getItemLayout={(data, index) => ({
          length: SCREEN_HEIGHT,
          offset: SCREEN_HEIGHT * index,
          index,
        })}
      />

      {/* Comment Modal */}
      {selectedReelForComment && (
        <CommentModal
          visible={!!selectedReelForComment}
          reelId={selectedReelForComment.id}
          reelTitle={selectedReelForComment.title}
          onClose={handleCommentModalClose}
        />
      )}

      {/* Review Modal */}
      {selectedReelForReview && (
        <ReviewModal
          visible={!!selectedReelForReview}
          reelId={selectedReelForReview.id}
          reelTitle={selectedReelForReview.title}
          onClose={() => setSelectedReelForReview(null)}
          onReviewSubmitted={handleReviewSubmitted}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
});