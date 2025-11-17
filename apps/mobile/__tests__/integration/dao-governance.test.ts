// apps/mobile/__tests__/integration/dao-governance.test.ts

// Integration tests for DAO governance in mobile app

import { renderHook, act, waitFor } from ‘@testing-library/react-native’;

import { WagmiConfig } from ‘wagmi’;

import { parseEther } from ‘viem’;

import { useGovernance } from ‘../../src/hooks/useGovernance’;

import { wagmiConfig } from ‘../../src/lib/wagmi’;

import { mockProposal, mockStakeInfo } from ‘../mocks/dao’;

describe(’DAO Governance Integration’, () => {

  const wrapper = ({ children }) => (

    <WagmiConfig config={wagmiConfig}>

      {children}

    </WagmiConfig>

  );

  beforeEach(() => {

    jest.clearAllMocks();

  });

  describe(’Proposal Management’, () => {

    it(’should fetch proposals from blockchain’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      await waitFor(() => {

        expect(result.current.proposals).toHaveLength(0);

      });

      act(() => {

        result.current.fetchProposals();

      });

      await waitFor(() => {

        expect(result.current.proposals.length).toBeGreaterThan(0);

        expect(result.current.loading).toBe(false);

      });

    });

    it(’should create a new proposal’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      const proposalData = {

        title: ‘Test Proposal’,

        description: ‘This is a test proposal’,

        type: 0, // PARAMETER_CHANGE

        targets: [’0x1234...’],

        values: [parseEther(’100’)],

        calldatas: [’0x’],

      };

      await act(async () => {

        await result.current.createProposal(proposalData);

      });

      await waitFor(() => {

        expect(result.current.isCreating).toBe(false);

      });

    });

    it(’should cast vote on proposal’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      await act(async () => {

        await result.current.vote(1, 1, ‘I support this proposal’);

      });

      await waitFor(() => {

        expect(result.current.isVoting).toBe(false);

      });

    });

  });

  describe(’Staking Operations’, () => {

    it(’should stake tokens’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      const stakeAmount = parseEther(’1000’);

      await act(async () => {

        await result.current.stake(stakeAmount);

      });

      await waitFor(() => {

        expect(result.current.isStaking).toBe(false);

        expect(result.current.userStake?.amount).toBeGreaterThan(0n);

      });

    });

    it(’should calculate staking rewards correctly’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      // Mock staked tokens with timestamp

      const mockStake = {

        amount: parseEther(’1000’),

        timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400), // 1 day ago

        rewards: parseEther(’0’),

      };

      // Calculate expected rewards (10% APY)

      const expectedRewards = (mockStake.amount * 10n * 86400n) / (365n * 86400n * 100n);

      await waitFor(() => {

        const rewards = result.current.userStake?.rewards || 0n;

        expect(rewards).toBeCloseTo(expectedRewards, 18);

      });

    });

    it(’should unstake tokens with rewards’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      const unstakeAmount = parseEther(’500’);

      await act(async () => {

        await result.current.unstake(unstakeAmount);

      });

      await waitFor(() => {

        expect(result.current.isUnstaking).toBe(false);

      });

    });

  });

  describe(’Treasury Management’, () => {

    it(’should fetch treasury balance’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      await waitFor(() => {

        expect(result.current.treasuryBalance).toBeGreaterThan(0n);

      });

    });

  });

  describe(’Error Handling’, () => {

    it(’should handle network errors gracefully’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      // Simulate network error

      jest.spyOn(global, ‘fetch’).mockRejectedValueOnce(new Error(’Network error’));

      await act(async () => {

        await result.current.fetchProposals();

      });

      // Should load from cache

      await waitFor(() => {

        expect(result.current.proposals).toBeDefined();

        expect(result.current.loading).toBe(false);

      });

    });

    it(’should require wallet connection for actions’, async () => {

      const { result } = renderHook(() => useGovernance(), { wrapper });

      // Mock no wallet connected

      jest.spyOn(require(’wagmi’), ‘useAccount’).mockReturnValue({

        address: null,

        isConnected: false,

      });

      await expect(

        result.current.vote(1, 1, ‘Test vote’)

      ).rejects.toThrow(’Wallet not connected’);

    });

  });

});