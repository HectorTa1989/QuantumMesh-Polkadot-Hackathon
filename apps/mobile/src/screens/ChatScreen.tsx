// apps/mobile/src/screens/ChatScreen.tsx

// Mobile chat screen with quantum encryption

import React, { useState, useRef, useEffect } from ‘react’;

import {

  View,

  Text,

  FlatList,

  KeyboardAvoidingView,

  Platform,

  TouchableOpacity,

  TextInput,

  StyleSheet,

  Alert,

  Animated,

} from ‘react-native’;

import {

  SafeAreaView,

  useSafeAreaInsets,

} from ‘react-native-safe-area-context’;

import Icon from ‘react-native-vector-icons/Ionicons’;

import { useNavigation, useRoute } from ‘@react-navigation/native’;

import ImagePicker from ‘react-native-image-crop-picker’;

import DocumentPicker from ‘react-native-document-picker’;

import Clipboard from ‘@react-native-clipboard/clipboard’;

import { useQuantumEncryption } from ‘../hooks/useQuantumEncryption’;

import { useMessages } from ‘../hooks/useMessages’;

import { MessageBubble } from ‘../components/MessageBubble’;

import { ChatHeader } from ‘../components/ChatHeader’;

import { MessageInput } from ‘../components/MessageInput’;

import { QuantumIndicator } from ‘../components/QuantumIndicator’;

import { VoiceRecorder } from ‘../components/VoiceRecorder’;

import { VideoCallOverlay } from ‘../components/VideoCallOverlay’;

import { colors } from ‘../theme’;

interface ChatScreenProps {

  route: {

    params: {

      channelId: string;

      channelName: string;

      isQuantumSecure: boolean;

    };

  };

}

export function ChatScreen({ route }: ChatScreenProps) {

  const { channelId, channelName, isQuantumSecure } = route.params;

  const navigation = useNavigation();

  const insets = useSafeAreaInsets();

  const [message, setMessage] = useState(’‘);

  const [isRecording, setIsRecording] = useState(false);

  const [showVideoCall, setShowVideoCall] = useState(false);

  const [selectedMessages, setSelectedMessages] = useState<string[]>([]);

  const [isSelectionMode, setIsSelectionMode] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  const inputRef = useRef<TextInput>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  const { encrypt, decrypt, isQuantumReady } = useQuantumEncryption();

  const {

    messages,

    loading,

    sendMessage,

    deleteMessage,

    editMessage,

    loadMore,

    hasMore,

  } = useMessages(channelId);

  useEffect(() => {

    // Animate quantum indicator

    if (isQuantumSecure && isQuantumReady) {

      Animated.timing(fadeAnim, {

        toValue: 1,

        duration: 500,

        useNativeDriver: true,

      }).start();

    }

  }, [isQuantumSecure, isQuantumReady]);

  const handleSend = async () => {

    if (!message.trim()) return;

    try {

      let finalMessage = message;

      // Encrypt if quantum secure

      if (isQuantumSecure && isQuantumReady) {

        const encrypted = await encrypt(message);

        finalMessage = encrypted.ciphertext;

      }

      await sendMessage({

        content: finalMessage,

        channelId,

        encrypted: isQuantumSecure,

      });

      setMessage(’‘);

      flatListRef.current?.scrollToEnd();

    } catch (error) {

      Alert.alert(’Error’, ‘Failed to send message’);

    }

  };

  const handleImagePick = async () => {

    try {

      const image = await ImagePicker.openPicker({

        width: 1200,

        height: 1200,

        cropping: true,

        compressImageQuality: 0.8,

      });

      // Handle image upload

      console.log(’Selected image:’, image);

    } catch (error) {

      console.log(’Image picker cancelled’);

    }

  };

  const handleDocumentPick = async () => {

    try {

      const result = await DocumentPicker.pick({

        type: [DocumentPicker.types.allFiles],

      });

      // Handle document upload

      console.log(’Selected document:’, result);

    } catch (error) {

      console.log(’Document picker cancelled’);

    }

  };

  const handleVoiceCall = () => {

    navigation.navigate(’VoiceCall’, { channelId, channelName });

  };

  const handleVideoCall = () => {

    setShowVideoCall(true);

  };

  const handleMessageLongPress = (messageId: string) => {

    if (!isSelectionMode) {

      setIsSelectionMode(true);

      setSelectedMessages([messageId]);

    }

  };

  const handleMessagePress = (messageId: string) => {

    if (isSelectionMode) {

      setSelectedMessages(prev =>

        prev.includes(messageId)

          ? prev.filter(id => id !== messageId)

          : [...prev, messageId]

      );

    }

  };

  const handleCopyMessages = () => {

    const textToCopy = selectedMessages

      .map(id => messages.find(m => m.id === id)?.content)

      .join(’\n’);

    Clipboard.setString(textToCopy);

    Alert.alert(’Copied’, ‘Messages copied to clipboard’);

    setIsSelectionMode(false);

    setSelectedMessages([]);

  };

  const handleDeleteMessages = () => {

    Alert.alert(

      ‘Delete Messages’,

      `Delete ${selectedMessages.length} message(s)?`,

      [

        { text: ‘Cancel’, style: ‘cancel’ },

        {

          text: ‘Delete’,

          style: ‘destructive’,

          onPress: async () => {

            for (const id of selectedMessages) {

              await deleteMessage(id);

            }

            setIsSelectionMode(false);

            setSelectedMessages([]);

          },

        },

      ]

    );

  };

  const renderMessage = ({ item }: any) => {

    return (

      <MessageBubble

        message={item}

        onLongPress={() => handleMessageLongPress(item.id)}

        onPress={() => handleMessagePress(item.id)}

        isSelected={selectedMessages.includes(item.id)}

        isSelectionMode={isSelectionMode}

        decrypt={isQuantumSecure ? decrypt : undefined}

      />

    );

  };

  return (

    <SafeAreaView style={styles.container} edges={[’top’]}>

      <ChatHeader

        title={channelName}

        subtitle={isQuantumSecure ? ‘Quantum Secure’ : ‘Standard Encryption’}

        onBackPress={() => navigation.goBack()}

        onVoiceCall={handleVoiceCall}

        onVideoCall={handleVideoCall}

        rightComponent={

          isQuantumSecure && (

            <Animated.View style={{ opacity: fadeAnim }}>

              <QuantumIndicator active={isQuantumReady} />

            </Animated.View>

          )

        }

      />

      {isSelectionMode && (

        <View style={styles.selectionBar}>

          <Text style={styles.selectionText}>

            {selectedMessages.length} selected

          </Text>

          <View style={styles.selectionActions}>

            <TouchableOpacity onPress={handleCopyMessages}>

              <Icon name=”copy-outline” size={24} color={colors.primary} />

            </TouchableOpacity>

            <TouchableOpacity onPress={handleDeleteMessages}>

              <Icon name=”trash-outline” size={24} color={colors.danger} />

            </TouchableOpacity>

            <TouchableOpacity onPress={() => {

              setIsSelectionMode(false);

              setSelectedMessages([]);

            }}>

              <Icon name=”close” size={24} color={colors.text} />

            </TouchableOpacity>

          </View>

        </View>

      )}

      <KeyboardAvoidingView

        style={styles.keyboardAvoid}

        behavior={Platform.OS === ‘ios’ ? ‘padding’ : undefined}

        keyboardVerticalOffset={insets.top}

      >

        <FlatList

          ref={flatListRef}

          data={messages}

          renderItem={renderMessage}

          keyExtractor={item => item.id}

          contentContainerStyle={styles.messagesList}

          inverted

          onEndReached={loadMore}

          onEndReachedThreshold={0.5}

          showsVerticalScrollIndicator={false}

        />

        <View style={styles.inputContainer}>

          <View style={styles.inputRow}>

            <TouchableOpacity

              style={styles.attachButton}

              onPress={handleImagePick}

            >

              <Icon name=”image-outline” size={24} color={colors.primary} />

            </TouchableOpacity>

            <TouchableOpacity

              style={styles.attachButton}

              onPress={handleDocumentPick}

            >

              <Icon name=”attach-outline” size={24} color={colors.primary} />

            </TouchableOpacity>

            <TextInput

              ref={inputRef}

              style={styles.textInput}

              value={message}

              onChangeText={setMessage}

              placeholder=”Type a message...”

              placeholderTextColor={colors.textSecondary}

              multiline

              maxHeight={100}

            />

            {message.trim() ? (

              <TouchableOpacity

                style={styles.sendButton}

                onPress={handleSend}

              >

                <Icon name=”send” size={24} color={colors.white} />

              </TouchableOpacity>

            ) : (

              <VoiceRecorder

                onRecordingComplete={(audioPath) => {

                  console.log(’Audio recorded:’, audioPath);

                }}

              />

            )}

          </View>

        </View>

      </KeyboardAvoidingView>

      {showVideoCall && (

        <VideoCallOverlay

          channelId={channelId}

          onClose={() => setShowVideoCall(false)}

        />

      )}

    </SafeAreaView>

  );

}

const styles = StyleSheet.create({

  container: {

    flex: 1,

    backgroundColor: colors.background,

  },

  keyboardAvoid: {

    flex: 1,

  },

  messagesList: {

    paddingHorizontal: 16,

    paddingBottom: 10,

  },

  inputContainer: {

    backgroundColor: colors.surface,

    borderTopWidth: 1,

    borderTopColor: colors.border,

    paddingHorizontal: 16,

    paddingVertical: 8,

    paddingBottom: Platform.OS === ‘ios’ ? 20 : 8,

  },

  inputRow: {

    flexDirection: ‘row’,

    alignItems: ‘flex-end’,

  },

  textInput: {

    flex: 1,

    backgroundColor: colors.inputBackground,

    borderRadius: 20,

    paddingHorizontal: 16,

    paddingVertical: 8,

    marginHorizontal: 8,

    maxHeight: 100,

    color: colors.text,

    fontSize: 16,

  },

  attachButton: {

    padding: 8,

  },

  sendButton: {

    backgroundColor: colors.primary,

    width: 40,

    height: 40,

    borderRadius: 20,

    justifyContent: ‘center’,

    alignItems: ‘center’,

  },

  selectionBar: {

    backgroundColor: colors.surface,

    flexDirection: ‘row’,

    justifyContent: ‘space-between’,

    alignItems: ‘center’,

    paddingHorizontal: 16,

    paddingVertical: 12,

    borderBottomWidth: 1,

    borderBottomColor: colors.border,

  },

  selectionText: {

    color: colors.text,

    fontSize: 16,

    fontWeight: ‘600’,

  },

  selectionActions: {

    flexDirection: ‘row’,

    gap: 20,

  },

});