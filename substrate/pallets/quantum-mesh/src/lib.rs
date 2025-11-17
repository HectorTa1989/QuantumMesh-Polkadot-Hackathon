// substrate/pallets/quantum-mesh/src/lib.rs

// QuantumMesh pallet for Substrate

#![cfg_attr(not(feature = “std”), no_std)]

use frame_support::{

    decl_module, decl_storage, decl_event, decl_error,

    ensure,

    traits::{Currency, ReservableCurrency, Randomness},

    dispatch::{DispatchResult, DispatchError},

};

use frame_system::ensure_signed;

use sp_std::{vec::Vec, collections::btree_map::BTreeMap};

use sp_runtime::traits::{Zero, Saturating};

use codec::{Encode, Decode};

// Pallet configuration trait

pub trait Config: frame_system::Config {

    type Event: From<Event<Self>> + Into<<Self as frame_system::Config>::Event>;

    type Currency: Currency<Self::AccountId> + ReservableCurrency<Self::AccountId>;

    type NodeStakeAmount: Get<BalanceOf<Self>>;

    type MessageFee: Get<BalanceOf<Self>>;

    type MaxMessageLength: Get<u32>;

    type RewardPeriod: Get<Self::BlockNumber>;

    type Randomness: Randomness<Self::Hash, Self::BlockNumber>;

}

type BalanceOf<T> = <<T as Config>::Currency as Currency<<T as frame_system::Config>::AccountId>>::Balance;

#[derive(Encode, Decode, Default, Clone, PartialEq)]

pub struct RelayNode<AccountId, Balance, BlockNumber> {

    pub operator: AccountId,

    pub peer_id: Vec<u8>,

    pub endpoint: Vec<u8>,

    pub stake: Balance,

    pub reputation: u32,

    pub messages_relayed: u64,

    pub rewards_earned: Balance,

    pub registered_at: BlockNumber,

    pub is_active: bool,

}

#[derive(Encode, Decode, Default, Clone, PartialEq)]

pub struct Message {

    pub id: Vec<u8>,

    pub sender: Vec<u8>,

    pub recipient: Vec<u8>,

    pub encrypted_content: Vec<u8>,

    pub timestamp: u64,

    pub signature: Vec<u8>,

}

#[derive(Encode, Decode, Default, Clone, PartialEq)]

pub struct Channel<AccountId, BlockNumber> {

    pub id: Vec<u8>,

    pub name: Vec<u8>,

    pub creator: AccountId,

    pub admins: Vec<AccountId>,

    pub members: Vec<AccountId>,

    pub is_quantum_secure: bool,

    pub created_at: BlockNumber,

}

// Storage items

decl_storage! {

    trait Store for Module<T: Config> as QuantumMesh {

        // Relay nodes

        RelayNodes get(fn relay_nodes): map hasher(blake2_128_concat) T::AccountId => Option<RelayNode<T::AccountId, BalanceOf<T>, T::BlockNumber>>;

        ActiveNodesList get(fn active_nodes): Vec<T::AccountId>;

        NodeCount get(fn node_count): u32;

        // Messages

        Messages get(fn messages): map hasher(blake2_128_concat) Vec<u8> => Option<Message>;

        MessageCount get(fn message_count): u64;

        MessageQueue get(fn message_queue): Vec<Vec<u8>>;

        // Channels

        Channels get(fn channels): map hasher(blake2_128_concat) Vec<u8> => Option<Channel<T::AccountId, T::BlockNumber>>;

        UserChannels get(fn user_channels): map hasher(blake2_128_concat) T::AccountId => Vec<Vec<u8>>;

        // Economics

        TotalStaked get(fn total_staked): BalanceOf<T>;

        RewardPool get(fn reward_pool): BalanceOf<T>;

        LastRewardBlock get(fn last_reward_block): T::BlockNumber;

        // Metrics

        NetworkMetrics get(fn network_metrics): NetworkStats;

    }

    add_extra_genesis {

        config(initial_nodes): Vec<(T::AccountId, Vec<u8>, Vec<u8>)>;

        build(|config: &GenesisConfig<T>| {

            for (account, peer_id, endpoint) in &config.initial_nodes {

                <Module<T>>::register_node_genesis(account.clone(), peer_id.clone(), endpoint.clone());

            }

        })

    }

}

#[derive(Encode, Decode, Default, Clone, PartialEq)]

pub struct NetworkStats {

    pub total_messages: u64,

    pub active_users: u32,

    pub average_latency: u32,

    pub network_health: u8,

}

// Events

decl_event!(

    pub enum Event<T> where 

        AccountId = <T as frame_system::Config>::AccountId,

        Balance = BalanceOf<T>,

    {

        // Node events

        NodeRegistered(AccountId, Vec<u8>),

        NodeUnregistered(AccountId),

        NodeSlashed(AccountId, Balance),

        // Message events

        MessageSent(Vec<u8>, Vec<u8>),

        MessageDelivered(Vec<u8>),

        MessageRelayed(Vec<u8>, AccountId),

        // Channel events

        ChannelCreated(Vec<u8>, AccountId),

        ChannelJoined(Vec<u8>, AccountId),

        ChannelLeft(Vec<u8>, AccountId),

        // Reward events

        RewardsDistributed(Balance),

        RewardsClaimed(AccountId, Balance),

    }

);

// Errors

decl_error! {

    pub enum Error for Module<T: Config> {

        // Node errors

        NodeAlreadyRegistered,

        NodeNotFound,

        InsufficientStake,

        NodeNotActive,

        // Message errors

        MessageTooLong,

        InvalidSignature,

        InsufficientFee,

        MessageNotFound,

        // Channel errors

        ChannelAlreadyExists,

        ChannelNotFound,

        NotChannelMember,

        NotChannelAdmin,

        // Economic errors

        InsufficientBalance,

        NoRewardsAvailable,

    }

}

// Dispatchable functions

decl_module! {

    pub struct Module<T: Config> for enum Call where origin: T::Origin {

        fn deposit_event() = default;

        type Error = Error<T>;

        const NodeStakeAmount: BalanceOf<T> = T::NodeStakeAmount::get();

        const MessageFee: BalanceOf<T> = T::MessageFee::get();

        const MaxMessageLength: u32 = T::MaxMessageLength::get();

        // Register as a relay node

        #[weight = 10_000]

        pub fn register_node(

            origin,

            peer_id: Vec<u8>,

            endpoint: Vec<u8>,

        ) -> DispatchResult {

            let account = ensure_signed(origin)?;

            ensure!(

                !RelayNodes::<T>::contains_key(&account),

                Error::<T>::NodeAlreadyRegistered

            );

            let stake = T::NodeStakeAmount::get();

            T::Currency::reserve(&account, stake)?;

            let node = RelayNode {

                operator: account.clone(),

                peer_id: peer_id.clone(),

                endpoint,

                stake,

                reputation: 100,

                messages_relayed: 0,

                rewards_earned: Zero::zero(),

                registered_at: <frame_system::Module<T>>::block_number(),

                is_active: true,

            };

            RelayNodes::<T>::insert(&account, &node);

            ActiveNodesList::mutate(|list| list.push(account.clone()));

            NodeCount::mutate(|c| *c += 1);

            TotalStaked::<T>::mutate(|t| *t = t.saturating_add(stake));

            Self::deposit_event(RawEvent::NodeRegistered(account, peer_id));

            Ok(())

        }

        // Unregister relay node

        #[weight = 5_000]

        pub fn unregister_node(origin) -> DispatchResult {

            let account = ensure_signed(origin)?;

            let node = RelayNodes::<T>::get(&account)

                .ok_or(Error::<T>::NodeNotFound)?;

            T::Currency::unreserve(&account, node.stake);

            RelayNodes::<T>::remove(&account);

            ActiveNodesList::mutate(|list| list.retain(|x| x != &account));

            NodeCount::mutate(|c| *c = c.saturating_sub(1));

            TotalStaked::<T>::mutate(|t| *t = t.saturating_sub(node.stake));

            Self::deposit_event(RawEvent::NodeUnregistered(account));

            Ok(())

        }

        // Send encrypted message

        #[weight = 1_000]

        pub fn send_message(

            origin,

            message_id: Vec<u8>,

            recipient: Vec<u8>,

            encrypted_content: Vec<u8>,

            signature: Vec<u8>,

        ) -> DispatchResult {

            let sender = ensure_signed(origin)?;

            ensure!(

                encrypted_content.len() <= T::MaxMessageLength::get() as usize,

                Error::<T>::MessageTooLong

            );

            let fee = T::MessageFee::get();

            T::Currency::transfer(

                &sender,

                &Self::reward_pool_account(),

                fee,

                ExistenceRequirement::KeepAlive,

            )?;

            let message = Message {

                id: message_id.clone(),

                sender: sender.encode(),

                recipient: recipient.clone(),

                encrypted_content,

                timestamp: <frame_system::Module<T>>::block_number().saturated_into(),

                signature,

            };

            Messages::insert(&message_id, &message);

            MessageQueue::mutate(|queue| queue.push(message_id.clone()));

            MessageCount::mutate(|c| *c += 1);

            RewardPool::<T>::mutate(|p| *p = p.saturating_add(fee));

            Self::deposit_event(RawEvent::MessageSent(message_id, recipient));

            Ok(())

        }

        // Relay message (called by relay nodes)

        #[weight = 500]

        pub fn relay_message(

            origin,

            message_id: Vec<u8>,

        ) -> DispatchResult {

            let relayer = ensure_signed(origin)?;

            let mut node = RelayNodes::<T>::get(&relayer)

                .ok_or(Error::<T>::NodeNotFound)?;

            ensure!(node.is_active, Error::<T>::NodeNotActive);

            let _message = Messages::get(&message_id)

                .ok_or(Error::<T>::MessageNotFound)?;

            // Update node stats

            node.messages_relayed += 1;

            node.reputation = node.reputation.saturating_add(1);

            RelayNodes::<T>::insert(&relayer, &node);

            Self::deposit_event(RawEvent::MessageRelayed(message_id, relayer));

            Ok(())

        }

        // Create channel

        #[weight = 5_000]

        pub fn create_channel(

            origin,

            channel_id: Vec<u8>,

            name: Vec<u8>,

            is_quantum_secure: bool,

        ) -> DispatchResult {

            let creator = ensure_signed(origin)?;

            ensure!(

                !Channels::<T>::contains_key(&channel_id),

                Error::<T>::ChannelAlreadyExists

            );

            let channel = Channel {

                id: channel_id.clone(),

                name,

                creator: creator.clone(),

                admins: vec![creator.clone()],

                members: vec![creator.clone()],

                is_quantum_secure,

                created_at: <frame_system::Module<T>>::block_number(),

            };

            Channels::<T>::insert(&channel_id, &channel);

            UserChannels::<T>::mutate(&creator, |channels| channels.push(channel_id.clone()));

            Self::deposit_event(RawEvent::ChannelCreated(channel_id, creator));

            Ok(())

        }

        // Distribute rewards (called periodically)

        #[weight = 10_000]

        pub fn distribute_rewards(origin) -> DispatchResult {

            ensure_root(origin)?;

            let current_block = <frame_system::Module<T>>::block_number();

            let last_reward = LastRewardBlock::<T>::get();

            if current_block.saturating_sub(last_reward) < T::RewardPeriod::get() {

                return Ok(());

            }

            let pool = RewardPool::<T>::get();

            if pool.is_zero() {

                return Ok(());

            }

            let active_nodes = ActiveNodesList::get();

            if active_nodes.is_empty() {

                return Ok(());

            }

            // Calculate total weight

            let mut total_weight = 0u64;

            for node_account in &active_nodes {

                if let Some(node) = RelayNodes::<T>::get(node_account) {

                    total_weight += node.messages_relayed.saturating_add(node.reputation as u64);

                }

            }

            if total_weight == 0 {

                return Ok(());

            }

            // Distribute rewards proportionally

            for node_account in &active_nodes {

                if let Some(mut node) = RelayNodes::<T>::get(node_account) {

                    let weight = node.messages_relayed.saturating_add(node.reputation as u64);

                    let reward = pool * weight.saturated_into::<u128>() / total_weight.saturated_into::<u128>();

                    node.rewards_earned = node.rewards_earned.saturating_add(reward.saturated_into());

                    RelayNodes::<T>::insert(node_account, node);

                    T::Currency::transfer(

                        &Self::reward_pool_account(),

                        node_account,

                        reward.saturated_into(),

                        ExistenceRequirement::AllowDeath,

                    )?;

                }

            }

            RewardPool::<T>::put(Zero::zero());

            LastRewardBlock::<T>::put(current_block);

            Self::deposit_event(RawEvent::RewardsDistributed(pool));

            Ok(())

        }

        fn on_finalize(block_number: T::BlockNumber) {

            // Clean up old messages from queue

            MessageQueue::mutate(|queue| {

                queue.retain(|msg_id| {

                    if let Some(msg) = Messages::get(msg_id) {

                        // Keep messages less than 24 hours old

                        let age = block_number.saturated_into::<u64>().saturating_sub(msg.timestamp);

                        age < 14400 // Assuming 6 second blocks

                    } else {

                        false

                    }

                });

            });

            // Update network metrics

            let metrics = NetworkStats {

                total_messages: MessageCount::get(),

                active_users: 0, // Would need to track this

                average_latency: 87, // Would calculate from actual data

                network_health: 98,

            };

            NetworkMetrics::put(metrics);

        }

    }

}

impl<T: Config> Module<T> {

    fn reward_pool_account() -> T::AccountId {

        T::ModuleId::get().into_account()

    }

    fn register_node_genesis(account: T::AccountId, peer_id: Vec<u8>, endpoint: Vec<u8>) {

        let node = RelayNode {

            operator: account.clone(),

            peer_id,

            endpoint,

            stake: Zero::zero(),

            reputation: 100,

            messages_relayed: 0,

            rewards_earned: Zero::zero(),

            registered_at: Zero::zero(),

            is_active: true,

        };

        RelayNodes::<T>::insert(&account, node);

        ActiveNodesList::mutate(|list| list.push(account));

        NodeCount::mutate(|c| *c += 1);

    }

}