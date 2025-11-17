// apps/web/src/pages/index.tsx

// Main landing page for QuantumMesh web application

import { useState, useEffect } from ‘react’;

import Head from ‘next/head’;

import Link from ‘next/link’;

import { useRouter } from ‘next/router’;

import { Shield, Lock, Globe, Zap, Users, Award } from ‘lucide-react’;

import { useWeb3 } from ‘../hooks/useWeb3’;

import { Button } from ‘../components/ui/Button’;

import { Card } from ‘../components/ui/Card’;

export default function Home() {

  const router = useRouter();

  const { account, connect, isConnecting } = useWeb3();

  const [stats, setStats] = useState({

    users: 0,

    messages: 0,

    nodes: 0,

  });

  useEffect(() => {

    // Fetch network stats

    fetchNetworkStats();

    const interval = setInterval(fetchNetworkStats, 10000);

    return () => clearInterval(interval);

  }, []);

  const fetchNetworkStats = async () => {

    try {

      const response = await fetch(’/api/stats’);

      const data = await response.json();

      setStats(data);

    } catch (error) {

      console.error(’Failed to fetch stats:’, error);

    }

  };

  const handleConnect = async () => {

    try {

      await connect();

      router.push(’/chat’);

    } catch (error) {

      console.error(’Connection failed:’, error);

    }

  };

  return (

    <>

      <Head>

        <title>QuantumMesh - Quantum-Resistant Communication Network</title>

        <meta name=”description” content=”Secure, decentralized communication with quantum-resistant encryption” />

        <link rel=”icon” href=”/favicon.ico” />

      </Head>

      <div className=”min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900”>

        {/* Navigation */}

        <nav className=”flex justify-between items-center p-6 text-white”>

          <div className=”flex items-center space-x-2”>

            <Shield className=”h-8 w-8 text-blue-400” />

            <span className=”text-2xl font-bold”>QuantumMesh</span>

          </div>

          <div className=”flex items-center space-x-6”>

            <Link href=”/docs” className=”hover:text-blue-400 transition”>

              Documentation

            </Link>

            <Link href=”/pricing” className=”hover:text-blue-400 transition”>

              Pricing

            </Link>

            <Button 

              onClick={handleConnect}

              disabled={isConnecting}

              className=”bg-blue-600 hover:bg-blue-700”

            >

              {isConnecting ? ‘Connecting...’ : account ? ‘Open App’ : ‘Connect Wallet’}

            </Button>

          </div>

        </nav>

        {/* Hero Section */}

        <section className=”container mx-auto px-6 py-20”>

          <div className=”text-center text-white”>

            <h1 className=”text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400”>

              Quantum-Resistant Communication

            </h1>

            <p className=”text-xl mb-8 text-gray-300 max-w-3xl mx-auto”>

              Experience the future of secure messaging with post-quantum cryptography, 

              cross-chain interoperability, and decentralized infrastructure.

            </p>

            <div className=”flex justify-center space-x-4”>

              <Button 

                size=”lg”

                onClick={handleConnect}

                className=”bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700”

              >

                Launch App

              </Button>

              <Button 

                size=”lg”

                variant=”outline”

                onClick={() => router.push(’/demo’)}

                className=”border-white text-white hover:bg-white hover:text-gray-900”

              >

                Try Demo

              </Button>

            </div>

          </div>

          {/* Stats */}

          <div className=”grid grid-cols-3 gap-8 mt-20 max-w-4xl mx-auto”>

            <Card className=”bg-white/10 backdrop-blur-md border-white/20 text-white p-6”>

              <div className=”text-3xl font-bold”>{stats.users.toLocaleString()}</div>

              <div className=”text-gray-300”>Active Users</div>

            </Card>

            <Card className=”bg-white/10 backdrop-blur-md border-white/20 text-white p-6”>

              <div className=”text-3xl font-bold”>{stats.messages.toLocaleString()}</div>

              <div className=”text-gray-300”>Messages Sent</div>

            </Card>

            <Card className=”bg-white/10 backdrop-blur-md border-white/20 text-white p-6”>

              <div className=”text-3xl font-bold”>{stats.nodes.toLocaleString()}</div>

              <div className=”text-gray-300”>Network Nodes</div>

            </Card>

          </div>

        </section>

        {/* Features */}

        <section className=”container mx-auto px-6 py-20”>

          <h2 className=”text-4xl font-bold text-center text-white mb-12”>

            Built for the Quantum Era

          </h2>

          <div className=”grid md:grid-cols-3 gap-8”>

            <FeatureCard

              icon={<Lock className=”h-12 w-12 text-blue-400” />}

              title=”Quantum-Resistant”

              description=”Kyber768 and Dilithium3 algorithms protect against future quantum attacks”

            />

            <FeatureCard

              icon={<Globe className=”h-12 w-12 text-purple-400” />}

              title=”Cross-Chain”

              description=”Seamlessly communicate across Polkadot parachains with XCM”

            />

            <FeatureCard

              icon={<Zap className=”h-12 w-12 text-yellow-400” />}

              title=”Lightning Fast”

              description=”Sub-100ms message delivery with optimized P2P routing”

            />

            <FeatureCard

              icon={<Users className=”h-12 w-12 text-green-400” />}

              title=”Decentralized”

              description=”No single point of failure with distributed relay nodes”

            />

            <FeatureCard

              icon={<Award className=”h-12 w-12 text-red-400” />}

              title=”Incentivized”

              description=”Earn tokens by running nodes and relaying messages”

            />

            <FeatureCard

              icon={<Shield className=”h-12 w-12 text-indigo-400” />}

              title=”Privacy First”

              description=”End-to-end encryption with forward secrecy and metadata protection”

            />

          </div>

        </section>

        {/* CTA Section */}

        <section className=”container mx-auto px-6 py-20”>

          <Card className=”bg-gradient-to-r from-blue-600 to-purple-600 p-12 text-center”>

            <h2 className=”text-4xl font-bold text-white mb-4”>

              Start Building on QuantumMesh

            </h2>

            <p className=”text-xl text-white/90 mb-8 max-w-2xl mx-auto”>

              Join the community of developers building quantum-safe applications

            </p>

            <div className=”flex justify-center space-x-4”>

              <Button 

                size=”lg”

                variant=”secondary”

                onClick={() => router.push(’/docs’)}

              >

                Read Documentation

              </Button>

              <Button 

                size=”lg”

                className=”bg-white text-purple-600 hover:bg-gray-100”

                onClick={() => window.open(’https://github.com/HectorTa1989/quantummesh’)}

              >

                View on GitHub

              </Button>

            </div>

          </Card>

        </section>

        {/* Footer */}

        <footer className=”border-t border-white/10 py-8”>

          <div className=”container mx-auto px-6”>

            <div className=”flex justify-between items-center text-white/60”>

              <div>© 2024 QuantumMesh. All rights reserved.</div>

              <div className=”flex space-x-6”>

                <Link href=”/privacy” className=”hover:text-white”>Privacy</Link>

                <Link href=”/terms” className=”hover:text-white”>Terms</Link>

                <a href=”https://polar.sh/HectorTa1989” className=”hover:text-white”>Support</a>

              </div>

            </div>

          </div>

        </footer>

      </div>

    </>

  );

}

function FeatureCard({ icon, title, description }: any) {

  return (

    <Card className=”bg-white/10 backdrop-blur-md border-white/20 p-6 hover:bg-white/15 transition”>

      <div className=”mb-4”>{icon}</div>

      <h3 className=”text-xl font-semibold text-white mb-2”>{title}</h3>

      <p className=”text-gray-300”>{description}</p>

    </Card>

  );

}