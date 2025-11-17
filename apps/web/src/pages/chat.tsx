// apps/web/src/pages/chat.tsx

// Main chat application interface

import { useState, useEffect, useRef, useCallback } from ‘react’;

import { useRouter } from ‘next/router’;

import { useQuery, useMutation, useSubscription } from ‘@apollo/client’;

import { Send, Paperclip, Phone, Video, Shield, Settings, Search } from ‘lucide-react’;

import { useWeb3 } from ‘../hooks/useWeb3’;

import { useQuantumCrypto } from ‘../hooks/useQuantumCrypto’;

import { GET_MESSAGES, SEND_MESSAGE, MESSAGE_RECEIVED } from ‘../graphql/queries’;

import { Message, Channel, User } from ‘../types’;

import { Button } from ‘../components/ui/Button’;

import { Input } from ‘../components/ui/Input’;

import { Avatar } from ‘../components/ui/Avatar’;

import { Badge } from ‘../components/ui/Badge’;

import { VideoCall } from ‘../components/VideoCall’;

import { FileUpload } from ‘../components/FileUpload’;

export default function Chat() {

  const router = useRouter();

  const { account, disconnect } = useWeb3();

  const { encrypt, decrypt, isQuantumSecure } = useQuantumCrypto();

  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);

  const [messageInput, setMessageInput] = useState(’‘);

  const [isEncrypted, setIsEncrypted] = useState(true);

  const [showVideoCall, setShowVideoCall] = useState(false);

  const [searchQuery, setSearchQuery] = useState(’‘);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // GraphQL queries

  const { data: messagesData, loading: messagesLoading } = useQuery(GET_MESSAGES, {

    variables: { channelId: selectedChannel?.id },

    skip: !selectedChannel,

  });

  const [sendMessage] = useMutation(SEND_MESSAGE);

  // Subscribe to new messages

  useSubscription(MESSAGE_RECEIVED, {

    variables: { channelId: selectedChannel?.id },

    onData: ({ data }) => {

      // Handle new message

      console.log(’New message:’, data);

    },

  });

  useEffect(() => {

    if (!account) {

      router.push(’/’);

    }

  }, [account, router]);

  useEffect(() => {

    scrollToBottom();

  }, [messagesData]);

  const scrollToBottom = () => {

    messagesEndRef.current?.scrollIntoView({ behavior: ‘smooth’ });

  };

  const handleSendMessage = async () => {

    if (!messageInput.trim() || !selectedChannel) return;

    try {

      let content = messageInput;

      let encryptionKey = ‘’;

      if (isEncrypted) {

        const encrypted = await encrypt(messageInput);

        content = encrypted.ciphertext;

        encryptionKey = encrypted.key;

      }

      await sendMessage({

        variables: {

          input: {

            channelId: selectedChannel.id,

            content,

            encrypted: isEncrypted,

            encryptionKey,

          },

        },

      });

      setMessageInput(’‘);

    } catch (error) {

      console.error(’Failed to send message:’, error);

    }

  };

  const handleKeyPress = (e: React.KeyboardEvent) => {

    if (e.key === ‘Enter’ && !e.shiftKey) {

      e.preventDefault();

      handleSendMessage();

    }

  };

  const renderMessage = (message: Message) => {

    let content = message.content;

    if (message.encrypted && message.encryptionKey) {

      try {

        content = decrypt(message.content, message.encryptionKey);

      } catch {

        content = ‘[Encrypted message - Unable to decrypt]’;

      }

    }

    return (

      <div

        key={message.id}

        className={`flex ${

                    message.sender.address === account ? ‘justify-end’ : ‘justify-start’

        } mb-4`}

      >

        <div className={`flex ${

          message.sender.address === account ? ‘flex-row-reverse’ : ‘flex-row’

        } items-start max-w-[70%]`}>

          <Avatar

            src={message.sender.avatar}

            alt={message.sender.username}

            className=”mx-2”

          />

          <div>

            <div className={`rounded-lg p-3 ${

              message.sender.address === account

                ? ‘bg-blue-600 text-white’

                : ‘bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white’

            }`}>

              <p className=”text-sm font-semibold mb-1”>

                {message.sender.username || `${message.sender.address.slice(0, 6)}...`}

              </p>

              <p className=”whitespace-pre-wrap”>{content}</p>

              {message.encrypted && (

                <Shield className=”inline h-3 w-3 ml-2 opacity-70” />

              )}

            </div>

            <p className=”text-xs text-gray-500 mt-1 px-2”>

              {new Date(message.timestamp).toLocaleTimeString()}

            </p>

          </div>

        </div>

      </div>

    );

  };

  return (

    <div className=”flex h-screen bg-gray-50 dark:bg-gray-900”>

      {/* Sidebar */}

      <div className=”w-80 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700”>

        {/* Header */}

        <div className=”p-4 border-b border-gray-200 dark:border-gray-700”>

          <div className=”flex items-center justify-between mb-4”>

            <div className=”flex items-center”>

              <Shield className=”h-6 w-6 text-blue-600 mr-2” />

              <span className=”font-bold text-lg”>QuantumMesh</span>

            </div>

            <Button

              variant=”ghost”

              size=”sm”

              onClick={() => router.push(’/settings’)}

            >

              <Settings className=”h-5 w-5” />

            </Button>

          </div>

          {/* Search */}

          <div className=”relative”>

            <Search className=”absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400” />

            <Input

              placeholder=”Search channels...”

              value={searchQuery}

              onChange={(e) => setSearchQuery(e.target.value)}

              className=”pl-10”

            />

          </div>

        </div>

        {/* Channels List */}

        <div className=”overflow-y-auto h-full pb-20”>

          <div className=”p-4”>

            <h3 className=”text-xs font-semibold text-gray-500 uppercase mb-2”>

              Channels

            </h3>

            {/* Channel items would be mapped here */}

            <ChannelItem

              name=”General”

              lastMessage=”Welcome to QuantumMesh!”

              unread={2}

              isQuantumSecure={true}

              onClick={() => setSelectedChannel({ id: ‘1’, name: ‘General’ } as Channel)}

            />

            <ChannelItem

              name=”Development”

              lastMessage=”New PR submitted”

              unread={0}

              isQuantumSecure={true}

              onClick={() => setSelectedChannel({ id: ‘2’, name: ‘Development’ } as Channel)}

            />

          </div>

        </div>

        {/* User Info */}

        <div className=”absolute bottom-0 w-80 p-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700”>

          <div className=”flex items-center justify-between”>

            <div className=”flex items-center”>

              <Avatar className=”h-8 w-8 mr-2” />

              <div>

                <p className=”text-sm font-semibold”>

                  {account?.slice(0, 6)}...{account?.slice(-4)}

                </p>

                <p className=”text-xs text-gray-500”>Online</p>

              </div>

            </div>

            <Button

              variant=”ghost”

              size=”sm”

              onClick={disconnect}

            >

              Disconnect

            </Button>

          </div>

        </div>

      </div>

      {/* Main Chat Area */}

      {selectedChannel ? (

        <div className=”flex-1 flex flex-col”>

          {/* Chat Header */}

          <div className=”p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700”>

            <div className=”flex items-center justify-between”>

              <div className=”flex items-center”>

                <h2 className=”text-lg font-semibold mr-2”>

                  {selectedChannel.name}

                </h2>

                {isQuantumSecure && (

                  <Badge variant=”success”>

                    <Shield className=”h-3 w-3 mr-1” />

                    Quantum Secure

                  </Badge>

                )}

              </div>

              <div className=”flex items-center space-x-2”>

                <Button

                  variant=”ghost”

                  size=”sm”

                  onClick={() => setShowVideoCall(true)}

                >

                  <Video className=”h-5 w-5” />

                </Button>

                <Button variant=”ghost” size=”sm”>

                  <Phone className=”h-5 w-5” />

                </Button>

              </div>

            </div>

          </div>

          {/* Messages */}

          <div className=”flex-1 overflow-y-auto p-4”>

            {messagesLoading ? (

              <div className=”flex justify-center items-center h-full”>

                <div className=”animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600” />

              </div>

            ) : (

              <>

                {messagesData?.messages.map(renderMessage)}

                <div ref={messagesEndRef} />

              </>

            )}

          </div>

          {/* Input Area */}

          <div className=”p-4 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700”>

            <div className=”flex items-end space-x-2”>

              <FileUpload onUpload={(file) => console.log(’File uploaded:’, file)}>

                <Button variant=”ghost” size=”sm”>

                  <Paperclip className=”h-5 w-5” />

                </Button>

              </FileUpload>

              <div className=”flex-1”>

                <textarea

                  value={messageInput}

                  onChange={(e) => setMessageInput(e.target.value)}

                  onKeyPress={handleKeyPress}

                  placeholder=”Type a message...”

                  className=”w-full p-2 border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-600 dark:bg-gray-700 dark:border-gray-600”

                  rows={1}

                />

              </div>

              <Button

                variant=”ghost”

                size=”sm”

                onClick={() => setIsEncrypted(!isEncrypted)}

                className={isEncrypted ? ‘text-blue-600’ : ‘text-gray-400’}

              >

                <Shield className=”h-5 w-5” />

              </Button>

              <Button

                onClick={handleSendMessage}

                disabled={!messageInput.trim()}

              >

                <Send className=”h-5 w-5” />

              </Button>

            </div>

          </div>

        </div>

      ) : (

        <div className=”flex-1 flex items-center justify-center”>

          <div className=”text-center”>

            <Shield className=”h-16 w-16 text-gray-400 mx-auto mb-4” />

            <h3 className=”text-lg font-semibold text-gray-600”>

              Select a channel to start messaging

            </h3>

            <p className=”text-gray-500 mt-2”>

              All messages are quantum-resistant encrypted

            </p>

          </div>

        </div>

      )}

      {/* Video Call Modal */}

      {showVideoCall && (

        <VideoCall

          channelId={selectedChannel?.id || ‘’}

          onClose={() => setShowVideoCall(false)}

        />

      )}

    </div>

  );

}

function ChannelItem({ name, lastMessage, unread, isQuantumSecure, onClick }: any) {

  return (

    <div

      onClick={onClick}

      className=”flex items-center p-3 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg cursor-pointer”

    >

      <div className=”flex-1”>

        <div className=”flex items-center justify-between”>

          <p className=”font-semibold”>{name}</p>

          {unread > 0 && (

            <Badge variant=”primary” className=”ml-2”>

              {unread}

            </Badge>

          )}

        </div>

        <p className=”text-sm text-gray-500 truncate”>{lastMessage}</p>

      </div>

      {isQuantumSecure && (

        <Shield className=”h-4 w-4 text-green-500 ml-2” />

      )}

    </div>

  );

}