// apps/mobile/src/hooks/useGovernance.ts

// Hook for interacting with DAO governance

import { useState, useEffect, useCallback } from ‘react’;

import {

  useAccount,

  useContractRead,

  useContractWrite,

  useContractReads,

  useWaitForTransaction,

} from ‘wagmi’;

import { formatEther, parseEther } from ‘viem’;

import AsyncStorage from ‘@react-native-async-storage/async-storage’;

import { QUANTUM_DAO_ABI, QUANTUM_TOKEN_ABI } from ‘../constants/abis’;

import { CONTRACT_ADDRESSES } from ‘../constants/addresses’;

interface Proposal {

  id: number;

  title: string;

  description: string;

  proposer: string;

  startBlock: bigint;

  endBlock: bigint;

  forVotes: bigint;

  againstVotes: bigint;

  abstainVotes: bigint;

  state: ProposalState;

  type: ProposalType;

  executed: boolean;

  cancelled: boolean;

}

enum ProposalState {

  Pending,

  Active,

  Canceled,

  Defeated,

  Succeeded,

  Queued,

  Expired,

  Executed,

}

enum ProposalType {

  PARAMETER_CHANGE,

  FUNDING_REQUEST,

  FEATURE_PROPOSAL,

  EMERGENCY_ACTION,

  NODE_REWARD_ADJUSTMENT,

  PROTOCOL_UPGRADE,

}

interface StakeInfo {

  amount: bigint;

  timestamp: bigint;

  rewards: bigint;

}

export function useGovernance() {

  const { address, isConnected } = useAccount();

  const [proposals, setProposals] = useState<Proposal[]>([]);

  const [loading, setLoading] = useState(false);

  const [userVotingPower, setUserVotingPower] = useState<bigint>(0n);

  const [userStake, setUserStake] = useState<StakeInfo | null>(null);

  const [treasuryBalance, setTreasuryBalance] = useState<bigint>(0n);

  // Read proposal count

  const { data: proposalCount } = useContractRead({

    address: CONTRACT_ADDRESSES.DAO,

    abi: QUANTUM_DAO_ABI,

    functionName: ‘proposalCount’,

  });

  // Read user voting power

  const { data: votingPower } = useContractRead({

    address: CONTRACT_ADDRESSES.TOKEN,

    abi: QUANTUM_TOKEN_ABI,

    functionName: ‘getVotes’,

    args: [address],

    enabled: !!address,

  });

  // Read user stake info

  const { data: stakeInfo } = useContractRead({

    address: CONTRACT_ADDRESSES.TOKEN,

    abi: QUANTUM_TOKEN_ABI,

    functionName: ‘stakes’,

    args: [address],

    enabled: !!address,

  });

  // Read treasury balance

  const { data: treasury } = useContractRead({

    address: CONTRACT_ADDRESSES.DAO,

    abi: QUANTUM_DAO_ABI,

    functionName: ‘treasuryBalance’,

  });

  // Contract write functions

  const { write: castVote, isLoading: isVoting } = useContractWrite({

    address: CONTRACT_ADDRESSES.DAO,

    abi: QUANTUM_DAO_ABI,

    functionName: ‘castVoteWithReason’,

  });

  const { write: createProposalWrite, isLoading: isCreating } = useContractWrite({

    address: CONTRACT_ADDRESSES.DAO,

    abi: QUANTUM_DAO_ABI,

    functionName: ‘propose’,

  });

  const { write: stakeTokens, isLoading: isStaking } = useContractWrite({

    address: CONTRACT_ADDRESSES.TOKEN,

    abi: QUANTUM_TOKEN_ABI,

    functionName: ‘stake’,

  });

  const { write: unstakeTokens, isLoading: isUnstaking } = useContractWrite({

    address: CONTRACT_ADDRESSES.TOKEN,

    abi: QUANTUM_TOKEN_ABI,

    functionName: ‘unstake’,

  });

  const { write: claimRewardsWrite, isLoading: isClaiming } = useContractWrite({

    address: CONTRACT_ADDRESSES.TOKEN,

    abi: QUANTUM_TOKEN_ABI,

    functionName: ‘claimRewards’,

  });

  // Fetch all proposals

  const fetchProposals = useCallback(async () => {

    if (!proposalCount) return;

    setLoading(true);

    try {

      const proposalsData: Proposal[] = [];

      for (let i = 0; i < Number(proposalCount); i++) {

        const proposal = await readProposal(i);

        if (proposal) {

          proposalsData.push(proposal);

        }

      }

      // Sort by most recent first

      proposalsData.sort((a, b) => b.id - a.id);

      setProposals(proposalsData);

      // Cache proposals

      await AsyncStorage.setItem(

        ‘cached_proposals’,

        JSON.stringify(proposalsData)

      );

    } catch (error) {

      console.error(’Failed to fetch proposals:’, error);

      // Load from cache if available

      const cached = await AsyncStorage.getItem(’cached_proposals’);

      if (cached) {

        setProposals(JSON.parse(cached));

      }

    }

    setLoading(false);

  }, [proposalCount]);

  // Read single proposal

  const readProposal = async (id: number): Promise<Proposal | null> => {

    try {

      // Implement contract read for proposal data

      // This would typically use multicall for efficiency

      return null; // Placeholder

    } catch (error) {

      console.error(`Failed to read proposal ${id}:`, error);

      return null;

    }

  };

  // Vote on proposal

  const vote = async (

    proposalId: number,

    support: number,

    reason?: string

  ) => {

    if (!address) throw new Error(’Wallet not connected’);

    castVote({

      args: [proposalId, support, reason || ‘’],

    });

  };

  // Create new proposal

  const createProposal = async (proposalData: {

    title: string;

    description: string;

    type: ProposalType;

    targets: string[];

    values: bigint[];

    calldatas: string[];

  }) => {

    if (!address) throw new Error(’Wallet not connected’);

    // Upload to IPFS

    const ipfsHash = await uploadToIPFS({

      title: proposalData.title,

      description: proposalData.description,

      proposer: address,

      timestamp: Date.now(),

    });

    createProposalWrite({

      args: [

        proposalData.title,

        proposalData.description,

        ipfsHash,

        proposalData.type,

        proposalData.targets,

        proposalData.values,

        proposalData.calldatas,

      ],

    });

  };

  // Stake tokens

  const stake = async (amount: bigint) => {

    if (!address) throw new Error(’Wallet not connected’);

    stakeTokens({

      args: [amount],

    });

  };

  // Unstake tokens

  const unstake = async (amount: bigint) => {

    if (!address) throw new Error(’Wallet not connected’);

    unstakeTokens({

      args: [amount],

    });

  };

  // Claim staking rewards

  const claimRewards = async () => {

    if (!address) throw new Error(’Wallet not connected’);

    claimRewardsWrite();

  };

  // Upload to IPFS

  const uploadToIPFS = async (data: any): Promise<string> => {

    try {

      const response = await fetch(’https://api.pinata.cloud/pinning/pinJSONToIPFS’, {

        method: ‘POST’,

        headers: {

          ‘Content-Type’: ‘application/json’,

          ‘Authorization’: `Bearer ${process.env.PINATA_API_KEY}`,

        },

        body: JSON.stringify(data),

      });

      const result = await response.json();

      return result.IpfsHash;

    } catch (error) {

      console.error(’Failed to upload to IPFS:’, error);

      throw error;

    }

  };

  // Update state when data changes

  useEffect(() => {

    if (votingPower) {

      setUserVotingPower(votingPower as bigint);

    }

  }, [votingPower]);

  useEffect(() => {

    if (stakeInfo) {

      setUserStake(stakeInfo as StakeInfo);

    }

  }, [stakeInfo]);

  useEffect(() => {

    if (treasury) {

      setTreasuryBalance(treasury as bigint);

    }

  }, [treasury]);

  useEffect(() => {

    if (isConnected) {

      fetchProposals();

    }

  }, [isConnected, fetchProposals]);

  return {

    proposals,

    loading,

    userVotingPower,

    userStake,

    treasuryBalance,

    fetchProposals,

    vote,

    createProposal,

    stake,

    unstake,

    claimRewards,

    isVoting,

    isCreating,

    isStaking,

    isUnstaking,

    isClaiming,

  };

}