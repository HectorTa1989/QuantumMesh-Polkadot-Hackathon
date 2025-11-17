// contracts/QuantumMeshToken.sol

// SPDX-License-Identifier: MIT

pragma solidity ^0.8.19;

import “@openzeppelin/contracts/token/ERC20/ERC20.sol”;

import “@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol”;

import “@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol”;

import “@openzeppelin/contracts/access/Ownable.sol”;

import “@openzeppelin/contracts/security/Pausable.sol”;

/**

 * @title QuantumMeshToken

 * @dev QM governance token with voting capabilities

 */

contract QuantumMeshToken is ERC20, ERC20Permit, ERC20Votes, Ownable, Pausable {

    // Token distribution

    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18; // 1 billion QM

    uint256 public constant INITIAL_SUPPLY = 100_000_000 * 10**18; // 100 million QM

    // Allocation percentages

    uint256 public constant TEAM_ALLOCATION = 15; // 15%

    uint256 public constant TREASURY_ALLOCATION = 20; // 20%

    uint256 public constant COMMUNITY_ALLOCATION = 30; // 30%

    uint256 public constant NODE_REWARDS_ALLOCATION = 20; // 20%

    uint256 public constant PUBLIC_SALE_ALLOCATION = 15; // 15%

    // Vesting schedules

    mapping(address => VestingSchedule) public vestingSchedules;

    struct VestingSchedule {

        uint256 totalAmount;

        uint256 releasedAmount;

        uint256 startTime;

        uint256 cliffDuration;

        uint256 vestingDuration;

    }

    // Staking

    mapping(address => StakeInfo) public stakes;

    uint256 public totalStaked;

    uint256 public stakingAPY = 10; // 10% APY

    struct StakeInfo {

        uint256 amount;

        uint256 timestamp;

        uint256 rewards;

    }

    // Events

    event TokensVested(address indexed beneficiary, uint256 amount);

    event Staked(address indexed user, uint256 amount);

    event Unstaked(address indexed user, uint256 amount, uint256 rewards);

    event RewardsDistributed(uint256 amount);

    event EmergencyWithdraw(address indexed user, uint256 amount);

    constructor(

        address _treasury,

        address _team,

        address _nodeRewards,

        address _community

    ) ERC20(”QuantumMesh”, “QM”) ERC20Permit(”QuantumMesh”) {

        // Mint initial supply

        _mint(_treasury, (INITIAL_SUPPLY * TREASURY_ALLOCATION) / 100);

        _mint(_nodeRewards, (INITIAL_SUPPLY * NODE_REWARDS_ALLOCATION) / 100);

        _mint(_community, (INITIAL_SUPPLY * COMMUNITY_ALLOCATION) / 100);

        // Setup team vesting (4 years with 1 year cliff)

        uint256 teamAmount = (INITIAL_SUPPLY * TEAM_ALLOCATION) / 100;

        _mint(address(this), teamAmount);

        _setupVesting(_team, teamAmount, 365 days, 4 * 365 days);

    }

    /**

     * @dev Setup vesting schedule

     */

    function _setupVesting(

        address _beneficiary,

        uint256 _amount,

        uint256 _cliff,

        uint256 _duration

    ) internal {

        vestingSchedules[_beneficiary] = VestingSchedule({

            totalAmount: _amount,

            releasedAmount: 0,

            startTime: block.timestamp,

            cliffDuration: _cliff,

            vestingDuration: _duration

        });

    }

    /**

     * @dev Release vested tokens

     */

    function releaseVested() external {

        VestingSchedule storage schedule = vestingSchedules[msg.sender];

        require(schedule.totalAmount > 0, “No vesting schedule”);

        uint256 releasable = _computeReleasableAmount(schedule);

        require(releasable > 0, “No tokens to release”);

        schedule.releasedAmount += releasable;

        _transfer(address(this), msg.sender, releasable);

        emit TokensVested(msg.sender, releasable);

    }

    /**

     * @dev Compute releasable amount

     */

    function _computeReleasableAmount(

        VestingSchedule memory schedule

    ) internal view returns (uint256) {

        if (block.timestamp < schedule.startTime + schedule.cliffDuration) {

            return 0;

        }

        uint256 timeFromStart = block.timestamp - schedule.startTime;

        uint256 vestedAmount;

        if (timeFromStart >= schedule.vestingDuration) {

            vestedAmount = schedule.totalAmount;

        } else {

            vestedAmount = (schedule.totalAmount * timeFromStart) / schedule.vestingDuration;

        }

        return vestedAmount - schedule.releasedAmount;

    }

    /**

     * @dev Stake tokens

     */

    function stake(uint256 _amount) external whenNotPaused {

        require(_amount > 0, “Cannot stake 0”);

        require(balanceOf(msg.sender) >= _amount, “Insufficient balance”);

        // Calculate pending rewards

        if (stakes[msg.sender].amount > 0) {

            uint256 pending = calculateRewards(msg.sender);

            stakes[msg.sender].rewards += pending;

        }

        // Transfer tokens to contract

        _transfer(msg.sender, address(this), _amount);

        // Update stake

        stakes[msg.sender].amount += _amount;

        stakes[msg.sender].timestamp = block.timestamp;

        totalStaked += _amount;

        // Update voting power

        _delegate(msg.sender, msg.sender);

        emit Staked(msg.sender, _amount);

    }

    /**

     * @dev Unstake tokens

     */

    function unstake(uint256 _amount) external {

        StakeInfo storage userStake = stakes[msg.sender];

        require(userStake.amount >= _amount, “Insufficient stake”);

        // Calculate rewards

        uint256 rewards = calculateRewards(msg.sender) + userStake.rewards;

        // Update stake

        userStake.amount -= _amount;

        userStake.timestamp = block.timestamp;

        userStake.rewards = 0;

        totalStaked -= _amount;

        // Transfer tokens and rewards

        _transfer(address(this), msg.sender, _amount + rewards);

        emit Unstaked(msg.sender, _amount, rewards);

    }

    /**

     * @dev Calculate staking rewards

     */

    function calculateRewards(address _user) public view returns (uint256) {

        StakeInfo memory userStake = stakes[_user];

        if (userStake.amount == 0) return 0;

        uint256 stakingDuration = block.timestamp - userStake.timestamp;

        uint256 rewards = (userStake.amount * stakingAPY * stakingDuration) / 

                         (365 days * 100);

        return rewards;

    }

    /**

     * @dev Emergency withdraw (forfeit rewards)

     */

    function emergencyWithdraw() external {

        StakeInfo storage userStake = stakes[msg.sender];

        uint256 amount = userStake.amount;

        require(amount > 0, “No stake”);

        userStake.amount = 0;

        userStake.timestamp = 0;

        userStake.rewards = 0;

        totalStaked -= amount;

        _transfer(address(this), msg.sender, amount);

        emit EmergencyWithdraw(msg.sender, amount);

    }

    /**

     * @dev Pause token transfers (emergency only)

     */

    function pause() external onlyOwner {

        _pause();

    }

    /**

     * @dev Unpause token transfers

     */

    function unpause() external onlyOwner {

        _unpause();

    }

    // Override functions

    function _afterTokenTransfer(

        address from,

        address to,

        uint256 amount

    ) internal override(ERC20, ERC20Votes) {

        super._afterTokenTransfer(from, to, amount);

    }

    function _mint(

        address to,

        uint256 amount

    ) internal override(ERC20, ERC20Votes) {

        require(totalSupply() + amount <= MAX_SUPPLY, “Max supply exceeded”);

        super._mint(to, amount);

    }

    function _burn(

        address account,

        uint256 amount

    ) internal override(ERC20, ERC20Votes) {

        super._burn(account, amount);

    }

}