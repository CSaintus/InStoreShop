// src/components/reels/ReelCard.tsx - FIXED POSITIONING
import { useState } from 'react';
import {
  View,
  Image,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Pressable,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ReelWithInteraction } from '../../types/reels.types';
import { useNavigation } from '@react-navigation/native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ReelCardProps {
  reel: ReelWithInteraction;
  isActive: boolean;
  onLike: () => void;
  onSave: () => void;
  onComment: () => void;
  onReview: () => void;
  onBuyNow: () => void;
}

export const ReelCard = ({ 
  reel, 
  isActive, 
  onLike, 
  onSave,
  onComment,
  onReview,
  onBuyNow,
}: ReelCardProps) => {
  const [isLiked, setIsLiked] = useState(reel.user_liked || false);
  const [isSaved, setIsSaved] = useState(reel.user_saved || false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [localLikesCount, setLocalLikesCount] = useState(reel.likes_count);
  const navigation = useNavigation();

  const handleLike = () => {
    const newLikedState = !isLiked;
    setIsLiked(newLikedState);
    setLocalLikesCount(prev => newLikedState ? prev + 1 : prev - 1);
    onLike();
  };

  const handleSave = () => {
    setIsSaved(!isSaved);
    onSave();
  };

  const handleShare = async () => {
    try {
      const result = await Share.share({
        message: `Check out this ${reel.reel_type} at ${reel.store_name}: ${reel.title}\n\nDownload InStore Shop to see more!`,
        title: reel.title,
      });

      if (result.action === Share.sharedAction) {
        Alert.alert('Success', 'Reel shared successfully!');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to share reel');
    }
  };

  const handleComment = () => {
    onComment();
  };

  const handleReview = () => {
    onReview();
  };

  const handleBuyNow = () => {
    onBuyNow();
  };

  const getReelTypeIcon = () => {
    switch (reel.reel_type) {
      case 'sale':
        return 'pricetag';
      case 'product':
        return 'cube';
      case 'special':
        return 'star';
      case 'announcement':
        return 'megaphone';
      default:
        return 'information-circle';
    }
  };

  const getReelTypeColor = () => {
    switch (reel.reel_type) {
      case 'sale':
        return '#FF3B30';
      case 'product':
        return '#007AFF';
      case 'special':
        return '#FFD700';
      case 'announcement':
        return '#34C759';
      default:
        return '#8E8E93';
    }
  };

  return (
    <View style={styles.container}>
      {/* Media Background */}
      <Image
        source={{ uri: reel.media_url }}
        style={styles.mediaBackground}
        resizeMode="cover"
      />

      {/* Gradient Overlays */}
      <LinearGradient
        colors={['rgba(0,0,0,0.4)', 'transparent']}
        style={styles.topGradient}
      />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.9)']}
        style={styles.bottomGradient}
      />

      {/* Top Bar - Store Info */}
      <View style={styles.topBar}>
        <View style={styles.storeInfo}>
          <View style={styles.storeIconContainer}>
            <Ionicons name="storefront" size={20} color="#fff" />
          </View>
          <View>
            <Text style={styles.storeName}>{reel.store_name}</Text>
            <Text style={styles.storeLocation}>{reel.store_city}</Text>
          </View>
        </View>

        {/* Reel Type Badge */}
        <View
          style={[
            styles.reelTypeBadge,
            { backgroundColor: getReelTypeColor() },
          ]}
        >
          <Ionicons name={getReelTypeIcon() as any} size={14} color="#fff" />
          <Text style={styles.reelTypeText}>
            {reel.reel_type.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Right Side - Action Buttons - MOVED HIGHER */}
      <View style={styles.actionsContainer}>
        {/* Like Button */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleLike}
          activeOpacity={0.7}
        >
          <View style={styles.actionIconContainer}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={30}
              color={isLiked ? '#FF3B30' : '#fff'}
            />
          </View>
          <Text style={styles.actionText}>{formatNumber(localLikesCount)}</Text>
        </TouchableOpacity>

        {/* Comment Button */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleComment}
          activeOpacity={0.7}
        >
          <View style={styles.actionIconContainer}>
            <Ionicons name="chatbubble-outline" size={28} color="#fff" />
          </View>
          <Text style={styles.actionText}>
            {formatNumber(reel.comments_count || 0)}
          </Text>
        </TouchableOpacity>

        {/* Review Button */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleReview}
          activeOpacity={0.7}
        >
          <View style={styles.actionIconContainer}>
            <Ionicons name="star-outline" size={28} color="#fff" />
          </View>
          <Text style={styles.actionText}>Review</Text>
        </TouchableOpacity>

        {/* Save Button */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleSave}
          activeOpacity={0.7}
        >
          <View style={styles.actionIconContainer}>
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={28}
              color={isSaved ? '#FFD700' : '#fff'}
            />
          </View>
          <Text style={styles.actionText}>Save</Text>
        </TouchableOpacity>

        {/* Share Button */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleShare}
          activeOpacity={0.7}
        >
          <View style={styles.actionIconContainer}>
            <Ionicons name="share-outline" size={28} color="#fff" />
          </View>
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Content - Text only */}
      <View style={styles.bottomContent}>
        <View style={styles.textContent}>
          <Text style={styles.title} numberOfLines={2}>
            {reel.title}
          </Text>

          {reel.description && (
            <Pressable
              onPress={() => setShowFullDescription(!showFullDescription)}
            >
              <Text
                style={styles.description}
                numberOfLines={showFullDescription ? undefined : 2}
              >
                {reel.description}
              </Text>
              {!showFullDescription && reel.description.length > 100 && (
                <Text style={styles.seeMore}>See more</Text>
              )}
            </Pressable>
          )}

          {/* Engagement Stats */}
          <View style={styles.stats}>
            <View style={styles.statItem}>
              <Ionicons name="eye-outline" size={16} color="#fff" />
              <Text style={styles.statText}>
                {formatNumber(reel.views_count)}
              </Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="chatbubble-outline" size={16} color="#fff" />
              <Text style={styles.statText}>
                {formatNumber(reel.comments_count || 0)}
              </Text>
            </View>
            {reel.reviews_count > 0 && (
              <View style={styles.statItem}>
                <Ionicons name="star" size={16} color="#FFD700" />
                <Text style={styles.statText}>
                  {reel.average_rating?.toFixed(1)} ({reel.reviews_count})
                </Text>
              </View>
            )}
          </View>

          {/* Buy Now Button */}
          <TouchableOpacity
            style={styles.buyNowButton}
            onPress={handleBuyNow}
            activeOpacity={0.8}
          >
            <Ionicons name="cart" size={20} color="#000" />
            <Text style={styles.buyNowText}>Buy Now</Text>
            <Ionicons name="arrow-forward" size={20} color="#000" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const formatNumber = (num: number): string => {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
};

const styles = StyleSheet.create({
  container: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: '#000',
  },
  mediaBackground: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  topGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 200,
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '60%',
  },
  topBar: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    zIndex: 10,
  },
  storeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 20,
    padding: 8,
    paddingRight: 16,
  },
  storeIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  storeName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  storeLocation: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
  },
  reelTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  reelTypeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  // FIXED: Action buttons now positioned higher and vertically centered
  actionsContainer: {
    position: 'absolute',
    right: 12,
    top: '35%', // Changed from bottom positioning to top percentage
    gap: 20,
    alignItems: 'center',
    zIndex: 10,
  },
  actionButton: {
    alignItems: 'center',
    gap: 4,
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  actionText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bottomContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 80, // Give space for action buttons
    padding: 16,
    paddingBottom: 40,
  },
  textContent: {
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  description: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  seeMore: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: '600',
  },
  stats: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
    marginBottom: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  buyNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD700',
    borderRadius: 28,
    paddingVertical: 14,
    paddingHorizontal: 24,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  buyNowText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});