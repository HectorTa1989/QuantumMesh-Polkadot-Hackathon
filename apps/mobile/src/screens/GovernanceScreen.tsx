// apps/mobile/src/screens/GovernanceScreen.tsx

// Mobile DAO governance interface

import React, { useState, useEffect } from ‘react’;

import {

  View,

  Text,

  ScrollView,

  TouchableOpacity,

  StyleSheet,

  RefreshControl,

  Alert,

  ActivityIndicator,

} from ‘react-native’;

import { useNavigation } from ‘@react-navigation/native’;

import Icon from ‘react-native-vector-icons/Ionicons’;

import { useAccount, useContractRead, useContractWrite } from ‘wagmi’;

import { formatEther, parseEther } from ‘viem’;

import { ProposalCard } from ‘../components/ProposalCard’;

import { VotingModal } from ‘../components/VotingModal’;

import { CreateProposalModal } from ‘../components/CreateProposalModal’;

import { StakingCard } from ‘../components/StakingCard’;

import { TreasuryOverview } from ‘../components/TreasuryOverview’;

import { useGovernance } from ‘../hooks/useGovernance’;

import { colors } from ‘../theme’;

export function GovernanceScreen() {

  const navigation = useNavigation();

  const { address, isConnected } = useAccount();

  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<’proposals’ | ‘staking’ | ‘treasury’>(’proposals’);

  const [selectedProposal, setSelectedProposal] = useState(null);

  const [showVotingModal, setShowVotingModal] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);

  const {

    proposals,

    userVotingPower,

    userStake,

    treasuryBalance,

    fetchProposals,

    vote,

    createProposal,

    stake,

    unstake,

    claimRewards,

  } = useGovernance();

  useEffect(() => {

    if (isConnected) {

      fetchProposals();

    }

  }, [isConnected]);

  const handleRefresh = async () => {

    setRefreshing(true);

    await fetchProposals();

    setRefreshing(false);

  };

  const handleVote = async (proposalId: number, support: number, reason?: string) => {

    try {

      await vote(proposalId, support, reason);

      Alert.alert(’Success’, ‘Vote cast successfully’);

      setShowVotingModal(false);

    } catch (error) {

      Alert.alert(’Error’, ‘Failed to cast vote’);

    }

  };

  const handleCreateProposal = async (proposalData: any) => {

    try {

      await createProposal(proposalData);

      Alert.alert(’Success’, ‘Proposal created successfully’);

      setShowCreateModal(false);

      fetchProposals();

    } catch (error) {

      Alert.alert(’Error’, ‘Failed to create proposal’);

    }

  };

  const handleStake = async (amount: string) => {

    try {

      await stake(parseEther(amount));

      Alert.alert(’Success’, ‘Tokens staked successfully’);

    } catch (error) {

      Alert.alert(’Error’, ‘Failed to stake tokens’);

    }

  };

  const handleUnstake = async (amount: string) => {

    try {

      await unstake(parseEther(amount));

      Alert.alert(’Success’, ‘Tokens unstaked successfully’);

    } catch (error) {

      Alert.alert(’Error’, ‘Failed to unstake tokens’);

    }

  };

  const renderContent = () => {

    switch (activeTab) {

      case ‘proposals’:

        return (

          <ScrollView

            style={styles.content}

            refreshControl={

              <RefreshControl

                refreshing={refreshing}

                onRefresh={handleRefresh}

                colors={[colors.primary]}

              />

            }

          >

            <View style={styles.header}>

              <Text style={styles.headerTitle}>Active Proposals</Text>

              <TouchableOpacity

                style={styles.createButton}

                onPress={() => setShowCreateModal(true)}

              >

                <Icon name=”add” size={24} color={colors.white} />

                <Text style={styles.createButtonText}>Create</Text>

              </TouchableOpacity>

            </View>

            {proposals.map((proposal) => (

              <ProposalCard

                key={proposal.id}

                proposal={proposal}

                onPress={() => {

                  setSelectedProposal(proposal);

                  setShowVotingModal(true);

                }}

                userVotingPower={userVotingPower}

              />

            ))}

          </ScrollView>

        );

      case ‘staking’:

        return (

          <ScrollView style={styles.content}>

            <StakingCard

              userStake={userStake}

              onStake={handleStake}

              onUnstake={handleUnstake}

              onClaimRewards={claimRewards}

            />

            <View style={styles.statsContainer}>

              <View style={styles.statCard}>

                <Text style={styles.statLabel}>Your Voting Power</Text>

                <Text style={styles.statValue}>

                  {formatEther(userVotingPower || 0n)} QM

                </Text>

              </View>

              <View style={styles.statCard}>

                <Text style={styles.statLabel}>Total Staked</Text>

                <Text style={styles.statValue}>

                  {formatEther(userStake?.amount || 0n)} QM

                </Text>

              </View>

              <View style={styles.statCard}>

                <Text style={styles.statLabel}>Pending Rewards</Text>

                <Text style={styles.statValue}>

                  {formatEther(userStake?.rewards || 0n)} QM

                </Text>

              </View>

              <View style={styles.statCard}>

                <Text style={styles.statLabel}>APY</Text>

                <Text style={styles.statValue}>10%</Text>

              </View>

            </View>

          </ScrollView>

        );

      case ‘treasury’:

        return (

          <ScrollView style={styles.content}>

            <TreasuryOverview

              balance={treasuryBalance}

              recentTransactions={[]}

            />

          </ScrollView>

        );

    }

  };

  if (!isConnected) {

    return (

      <View style={styles.emptyState}>

        <Icon name=”wallet-outline” size={64} color={colors.textSecondary} />

        <Text style={styles.emptyStateText}>Connect your wallet to participate in governance</Text>

        <TouchableOpacity

          style={styles.connectButton}

          onPress={() => navigation.navigate(’WalletConnect’)}

        >

          <Text style={styles.connectButtonText}>Connect Wallet</Text>

        </TouchableOpacity>

      </View>

    );

  }

  return (

    <View style={styles.container}>

      <View style={styles.tabs}>

        <TouchableOpacity

          style={[styles.tab, activeTab === ‘proposals’ && styles.activeTab]}

          onPress={() => setActiveTab(’proposals’)}

        >

          <Text style={[styles.tabText, activeTab === ‘proposals’ && styles.activeTabText]}>

            Proposals

          </Text>

        </TouchableOpacity>

        <TouchableOpacity

          style={[styles.tab, activeTab === ‘staking’ && styles.activeTab]}

          onPress={() => setActiveTab(’staking’)}

        >

          <Text style={[styles.tabText, activeTab === ‘staking’ && styles.activeTabText]}>

            Staking

          </Text>

        </TouchableOpacity>

        <TouchableOpacity

          style={[styles.tab, activeTab === ‘treasury’ && styles.activeTab]}

          onPress={() => setActiveTab(’treasury’)}

        >

          <Text style={[styles.tabText, activeTab === ‘treasury’ && styles.activeTabText]}>

            Treasury

          </Text>

        </TouchableOpacity>

      </View>

      {renderContent()}

      <VotingModal

        visible={showVotingModal}

        proposal={selectedProposal}

        onVote={handleVote}

        onClose={() => setShowVotingModal(false)}

      />

      <CreateProposalModal

        visible={showCreateModal}

        onCreate={handleCreateProposal}

        onClose={() => setShowCreateModal(false)}

      />

    </View>

  );

}

const styles = StyleSheet.create({

  container: {

    flex: 1,

    backgroundColor: colors.background,

  },

  tabs: {

    flexDirection: ‘row’,

    backgroundColor: colors.surface,

    borderBottomWidth: 1,

    borderBottomColor: colors.border,

  },

  tab: {

    flex: 1,

    paddingVertical: 16,

    alignItems: ‘center’,

  },

  activeTab: {

    borderBottomWidth: 2,

    borderBottomColor: colors.primary,

  },

  tabText: {

    fontSize: 16,

    color: colors.textSecondary,

    fontWeight: ‘500’,

  },

  activeTabText: {

    color: colors.primary,

  },

  content: {

    flex: 1,

    padding: 16,

  },

  header: {

    flexDirection: ‘row’,

    justifyContent: ‘space-between’,

    alignItems: ‘center’,

    marginBottom: 20,

  },

  headerTitle: {

    fontSize: 24,

    fontWeight: ‘bold’,

    color: colors.text,

  },

  createButton: {

    flexDirection: ‘row’,

    backgroundColor: colors.primary,

    paddingHorizontal: 16,

    paddingVertical: 8,

    borderRadius: 20,

    alignItems: ‘center’,

    gap: 4,

  },

  createButtonText: {

    color: colors.white,

    fontWeight: ‘600’,

  },

  statsContainer: {

    flexDirection: ‘row’,

    flexWrap: ‘wrap’,

    gap: 12,

    marginTop: 20,

  },

  statCard: {

    flex: 1,

    minWidth: ‘45%’,

    backgroundColor: colors.surface,

    padding: 16,

    borderRadius: 12,

    borderWidth: 1,

    borderColor: colors.border,

  },

  statLabel: {

    fontSize: 14,

    color: colors.textSecondary,

    marginBottom: 8,

  },

  statValue: {

    fontSize: 20,

    fontWeight: ‘bold’,

    color: colors.text,

  },

  emptyState: {

    flex: 1,

    justifyContent: ‘center’,

    alignItems: ‘center’,

    padding: 32,

  },

  emptyStateText: {

    fontSize: 16,

    color: colors.textSecondary,

    textAlign: ‘center’,

    marginVertical: 16,

  },

  connectButton: {

    backgroundColor: colors.primary,

    paddingHorizontal: 24,

    paddingVertical: 12,

    borderRadius: 24,

  },

  connectButtonText: {

    color: colors.white,

    fontWeight: ‘600’,

    fontSize: 16,

  },

});