// services/p2p-node/src/main.rs

// P2P networking node for message relay

use libp2p::{

    core::upgrade,

    floodsub::{Floodsub, FloodsubEvent, Topic},

    futures::StreamExt,

    identity,

    mdns::{Mdns, MdnsEvent},

    mplex,

    noise::{Keypair, NoiseConfig, X25519Spec},

    swarm::{Swarm, SwarmBuilder, SwarmEvent},

    tcp::TokioTcpConfig,

    NetworkBehaviour, PeerId, Transport,

};

use serde::{Deserialize, Serialize};

use std::{

    collections::HashMap,

    error::Error,

    sync::Arc,

    time::Duration,

};

use tokio::{

    io::{self, AsyncBufReadExt},

    sync::RwLock,

    time::sleep,

};

#[derive(NetworkBehaviour)]

#[behaviour(out_event = “P2PEvent”)]

struct P2PBehaviour {

    floodsub: Floodsub,

    mdns: Mdns,

}

#[derive(Debug)]

enum P2PEvent {

    Floodsub(FloodsubEvent),

    Mdns(MdnsEvent),

}

impl From<FloodsubEvent> for P2PEvent {

    fn from(event: FloodsubEvent) -> Self {

        P2PEvent::Floodsub(event)

    }

}

impl From<MdnsEvent> for P2PEvent {

    fn from(event: MdnsEvent) -> Self {

        P2PEvent::Mdns(event)

    }

}

#[derive(Debug, Clone, Serialize, Deserialize)]

struct Message {

    id: String,

    sender: String,

    recipient: String,

    content: Vec<u8>,

    timestamp: i64,

    signature: Vec<u8>,

}

#[derive(Clone)]

struct P2PNode {

    peer_id: PeerId,

    messages: Arc<RwLock<HashMap<String, Message>>>,

    peers: Arc<RwLock<Vec<PeerId>>>,

}

impl P2PNode {

    fn new(peer_id: PeerId) -> Self {

        Self {

            peer_id,

            messages: Arc::new(RwLock::new(HashMap::new())),

            peers: Arc::new(RwLock::new(Vec::new())),

        }

    }

    async fn handle_message(&self, msg: Message) {

        println!(”📨 Received message: {:?}”, msg.id);

        // Store message

        let mut messages = self.messages.write().await;

        messages.insert(msg.id.clone(), msg.clone());

        // Process message (decrypt, verify, etc.)

        self.process_message(msg).await;

    }

    async fn process_message(&self, msg: Message) {

        // Verify signature

        if !self.verify_signature(&msg).await {

            println!(”⚠️ Invalid signature for message: {}”, msg.id);

            return;

        }

        // Route to recipient

        if msg.recipient == self.peer_id.to_string() {

            println!(”✅ Message delivered to local peer”);

            self.deliver_to_application(msg).await;

        } else {

            println!(”🔄 Relaying message to network”);

            self.relay_message(msg).await;

        }

    }

    async fn verify_signature(&self, _msg: &Message) -> bool {

        // Implement signature verification using quantum-resistant algorithms

        true

    }

    async fn deliver_to_application(&self, msg: Message) {

        // Send to local application via WebSocket or IPC

        println!(”📬 Delivering message to application: {}”, msg.id);

    }

    async fn relay_message(&self, _msg: Message) {

        // Forward message to other peers

        println!(”🔄 Relaying message through network”);

    }

    async fn broadcast_peer_discovery(&self) {

        loop {

            let peers = self.peers.read().await;

            println!(”👥 Connected peers: {}”, peers.len());

            sleep(Duration::from_secs(30)).await;

        }

    }

}

#[tokio::main]

async fn main() -> Result<(), Box<dyn Error>> {

    env_logger::init();

    // Create identity

    let id_keys = identity::Keypair::generate_ed25519();

    let peer_id = PeerId::from(id_keys.public());

    println!(”🚀 Starting P2P node with ID: {}”, peer_id);

    // Create transport

    let auth_keys = Keypair::<X25519Spec>::new()

        .into_authentic(&id_keys)

        .expect(”Failed to create authentic keypair”);

    let transport = TokioTcpConfig::new()

        .nodelay(true)

        .upgrade(upgrade::Version::V1)

        .authenticate(NoiseConfig::xx(auth_keys).into_authenticated())

        .multiplex(mplex::MplexConfig::new())

        .boxed();

    // Create network behaviour

    let mut behaviour = P2PBehaviour {

        floodsub: Floodsub::new(peer_id),

        mdns: Mdns::new(Default::default()).await?,

    };

    // Subscribe to topics

    let topic = Topic::new(”quantummesh”);

    behaviour.floodsub.subscribe(topic.clone());

    // Create swarm

    let mut swarm = SwarmBuilder::new(transport, behaviour, peer_id)

        .executor(Box::new(|fut| {

            tokio::spawn(fut);

        }))

        .build();

    // Listen on all interfaces

    swarm.listen_on(”/ip4/0.0.0.0/tcp/0”.parse()?)?;

    // Create node instance

    let node = P2PNode::new(peer_id);

    let node_clone = node.clone();

    // Start peer discovery task

    tokio::spawn(async move {

        node_clone.broadcast_peer_discovery().await;

    });

    // Handle stdin for sending messages

    let mut stdin = io::BufReader::new(io::stdin()).lines();

    // Event loop

    loop {

        tokio::select! {

            line = stdin.next_line() => {

                if let Ok(Some(line)) = line {

                    // Parse and send message

                    let msg = Message {

                        id: uuid::Uuid::new_v4().to_string(),

                        sender: peer_id.to_string(),

                        recipient: “broadcast”.to_string(),

                        content: line.as_bytes().to_vec(),

                        timestamp: chrono::Utc::now().timestamp(),

                        signature: vec![],

                    };

                    let msg_json = serde_json::to_string(&msg)?;

                    swarm

                        .behaviour_mut()

                        .floodsub

                        .publish(topic.clone(), msg_json.as_bytes());

                }

            }

            event = swarm.select_next_some() => {

                match event {

                    SwarmEvent::NewListenAddr { address, .. } => {

                        println!(”📡 Listening on: {}”, address);

                    }

                    SwarmEvent::Behaviour(P2PEvent::Mdns(MdnsEvent::Discovered(peers))) => {

                        for (peer, _) in peers {

                            println!(”🔍 Discovered peer: {}”, peer);

                            swarm.behaviour_mut().floodsub.add_node_to_partial_view(peer);

                            let mut node_peers = node.peers.write().await;

                            node_peers.push(peer);

                        }

                    }

                                        SwarmEvent::Behaviour(P2PEvent::Mdns(MdnsEvent::Expired(peers))) => {

                        for (peer, _) in peers {

                            println!(”🔌 Peer disconnected: {}”, peer);

                            swarm.behaviour_mut().floodsub.remove_node_from_partial_view(&peer);

                            let mut node_peers = node.peers.write().await;

                            node_peers.retain(|&x| x != peer);

                        }

                    }

                    SwarmEvent::Behaviour(P2PEvent::Floodsub(FloodsubEvent::Message(msg))) => {

                        if let Ok(message) = serde_json::from_slice::<Message>(&msg.data) {

                            node.handle_message(message).await;

                        }

                    }

                    _ => {}

                }

            }

        }

    }

}