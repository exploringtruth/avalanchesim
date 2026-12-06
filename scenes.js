export const scenes = {
  "opening": {
    "parent": null,
    "choice": "",
    "title": "Closed chute ahead",
    "story": "Side view. The stickman skis toward a junction within a patrolled ski area. A rope and sign mark the chute as closed for avalanche hazard. The open marked trail goes around it. An attendant at the lift station can see the upper chute, but a bend hides the lower section.",
    "phase": "trail"
  },
  "avoid-closed-trail": {
    "parent": "opening",
    "choice": "Stay on the open trail",
    "title": "Avoided the avalanche",
    "story": "He follows the signed route outside the chute. Up the adjacent slope, snow releases and stays in the closed area. From a safe spot he alerts patrol, then skis to base.",
    "phase": "trail",
    "ending": "ski"
  },
  "avalanche-release": {
    "parent": "opening",
    "choice": "Enter the closed chute",
    "title": "An avalanche breaks loose uphill",
    "story": "He skis into the closed chute. The side view shows a crack uphill and the screen jolts. He looks back, says “Oh no, avalanche coming!” and yells “Avalanche!” as moving snow approaches. The action slows and a 10-second game countdown starts.",
    "phase": "trail"
  },
  "opening-edge": {
    "parent": "avalanche-release",
    "choice": "Cut toward the edge",
    "title": "A rock is within reach",
    "story": "He angles toward a reachable shoulder beyond the slide's path. His uphill ski reaches the edge. The downhill ski slips and a rock comes within arm's reach. The player has 4 seconds to choose.",
    "phase": "trail"
  },
  "opening-downhill": {
    "parent": "avalanche-release",
    "choice": "Squat and ski straight downhill",
    "title": "The avalanche gains on him",
    "story": "He tucks and stays in the chute. The avalanche gains on him. A nearby shoulder is still within reach before the drop. The player has 5 seconds to choose.",
    "phase": "trail"
  },
  "opening-timeout": {
    "parent": "avalanche-release",
    "choice": "10 seconds pass without a choice",
    "title": "The slide catches his skis",
    "story": "At zero, the snow catches his skis. He starts tumbling inside the moving slide.",
    "phase": "trail",
    "ending": "slide"
  },
  "edge-commit": {
    "parent": "opening-edge",
    "choice": "Commit to the turn",
    "title": "He clears the rock and reaches a tree",
    "story": "He turns past the rock and reaches the edge of the moving snow. A low branch is within reach, and the shoulder opens up ahead.",
    "phase": "trail"
  },
  "tree-commit": {
    "parent": "edge-commit",
    "choice": "Keep turning onto the shoulder",
    "title": "Skis down to base",
    "story": "He gets both skis onto the shoulder beyond the flow. From safety he reports the slide location to patrol, then follows a separate open route to base.",
    "phase": "trail",
    "ending": "ski"
  },
  "edge-rock": {
    "parent": "opening-edge",
    "choice": "Reach for the rock",
    "title": "He hits the rock and is badly injured",
    "story": "The moving snow drives him into the outcrop. The impact badly injures him, and the slide carries him downhill.",
    "phase": "slide",
    "next": "rock-burial"
  },
  "rock-burial": {
    "parent": null,
    "choice": "",
    "title": "The slide buries him after the impact",
    "story": "He is too badly injured to move as the debris settles over him.",
    "phase": "burial",
    "ending": "snow",
    "next": "rock-fatal"
  },
  "rock-fatal": {
    "parent": null,
    "choice": "",
    "title": "Fatal burial after the impact",
    "story": "He dies after sustaining severe injuries in the collision and being completely buried.",
    "phase": "burial",
    "ending": "fatal"
  },
  "edge-timeout": {
    "parent": "opening-edge",
    "choice": "4 seconds pass without a choice",
    "title": "The slide sweeps him off his skis",
    "story": "His downhill ski twists and the slide takes his legs out. He tumbles just inside the edge.",
    "phase": "trail",
    "ending": "slide"
  },
  "edge-tree": {
    "parent": "edge-commit",
    "choice": "Grab the low branch and brace",
    "title": "He braces against the tree",
    "story": "He grabs the low branch at the edge of the slide and braces against the trunk with both boots on the slope.",
    "phase": "trail"
  },
  "tree-edge-timeout": {
    "parent": "edge-commit",
    "choice": "4 seconds pass without a choice",
    "title": "Snow takes his skis at the edge",
    "story": "The moving snow catches his skis before he can reach the shoulder.",
    "phase": "trail",
    "ending": "slide"
  },
  "tree-pull-up": {
    "parent": "edge-tree",
    "choice": "Step past the trunk onto the shoulder",
    "title": "His ski snags at the trunk",
    "story": "He steps around the trunk onto the shoulder. One ski snags at the base of the tree, leaving him with a free boot.",
    "phase": "trail"
  },
  "tree-wrap": {
    "parent": "edge-tree",
    "choice": "Stay braced against the trunk",
    "title": "The snow pins his legs at the tree",
    "story": "Packed debris pins his legs and skis on the shoulder. His head, chest and one arm stay clear, so he can reach the phone in his chest pocket.",
    "phase": "trail"
  },
  "tree-grip-timeout": {
    "parent": "edge-tree",
    "choice": "6 seconds pass without a choice",
    "title": "Pulled back into the avalanche",
    "story": "His boots slide off the shoulder and he loses his grip on the branch.",
    "phase": "trail",
    "ending": "slide"
  },
  "wedged-binding": {
    "parent": "tree-pull-up",
    "choice": "Leave the loose ski and get clear",
    "title": "Escaped with one ski",
    "story": "He leaves the snagged ski and scrambles onto the shoulder. An easy service path is nearby. He's unhurt and can reach his phone. Call ski patrol is untimed.",
    "phase": "trail"
  },
  "wedged-pull": {
    "parent": "tree-pull-up",
    "choice": "Reach back for the loose ski",
    "title": "Out of the flow with a twisted knee",
    "story": "He twists back to grab the ski. His planted knee gives way, and he lands on the shoulder unable to stand. He waits until the slide passes and then can call ski patrol.",
    "phase": "trail"
  },
  "wedged-timeout": {
    "parent": "tree-pull-up",
    "choice": "5 seconds pass without a choice",
    "title": "Pulled away from the tree",
    "story": "As the snow pulls him away from the tree, his planted knee twists. He tumbles inside the edge of the flow with the injured knee.",
    "phase": "trail",
    "ending": "slide"
  },
  "knee-call-patrol": {
    "parent": "wedged-pull",
    "choice": "Call ski patrol",
    "title": "Stretcher to base",
    "story": "Patrol assesses and supports his injured knee, then takes him to the base first-aid station in a rescue toboggan.",
    "phase": "trail",
    "ending": "patrol"
  },
  "binding-call-patrol": {
    "parent": "wedged-binding",
    "choice": "Call ski patrol",
    "title": "Walks to base with patrol",
    "story": "He calls from the shoulder. Patrol meets him, checks him over, and walks with him down the gentle service path outside the slide's runout.",
    "phase": "trail",
    "ending": "patrol"
  },
  "pinned-call-patrol": {
    "parent": "tree-wrap",
    "choice": "Call ski patrol",
    "title": "Patrol digs him out",
    "story": "From above the snow he gives patrol his location. Once responders can reach him safely, they dig out his legs and assess him. The scene ends with him in patrol's care.",
    "phase": "trail",
    "ending": "patrol"
  },
  "downhill-turn": {
    "parent": "opening-downhill",
    "choice": "Cut onto the shoulder",
    "title": "Skis down to base",
    "story": "He abandons the downhill line and cuts onto the nearby shoulder just before the flow reaches him. From safety he reports the slide, then follows a separate open route to base.",
    "phase": "trail",
    "ending": "ski"
  },
  "downhill-drop": {
    "parent": "opening-downhill",
    "choice": "Stay tucked over the drop",
    "title": "Swept into the avalanche",
    "story": "He skis over the drop. The moving snow catches him on landing and he starts tumbling.",
    "phase": "trail",
    "ending": "slide"
  },
  "downhill-zero": {
    "parent": "opening-downhill",
    "choice": "5 seconds pass without a choice",
    "title": "Swept into the avalanche",
    "story": "The avalanche catches up at the lip and knocks both skis out from under him. He tumbles into the main flow.",
    "phase": "trail",
    "ending": "slide"
  },
  "slide-start": {
    "parent": null,
    "choice": "",
    "title": "The slide carries him downhill",
    "story": "The flow carries him downhill. The chute's upper section is visible from the lift station. The lower bend blocks the attendant's view.",
    "phase": "slide"
  },
  "flow-push-up": {
    "parent": "slide-start",
    "choice": "Fight toward the surface",
    "title": "His shoulders reach the surface",
    "story": "He pushes toward the surface as the snow slows. His shoulders rise briefly and he can still move both hands.",
    "phase": "slide"
  },
  "flow-upright": {
    "parent": "slide-start",
    "choice": "Work toward the side, if within reach",
    "title": "He reaches the edge of the slide",
    "story": "He works sideways toward firm snow. His legs are still in the moving debris. The snow is slowing around him.",
    "phase": "slide"
  },
  "flow-sit": {
    "parent": "slide-start",
    "choice": "Try to shed a ski",
    "title": "Still caught with one ski",
    "story": "One ski comes loose. The flow keeps carrying him and begins to slow. One hand is still near his face.",
    "phase": "slide"
  },
  "swept-timeout": {
    "parent": "slide-start",
    "choice": "4 seconds pass without a choice",
    "title": "The slide slows, one hand free",
    "story": "He tumbles as the slide slows. One hand is still free, but the debris is beginning to hold the rest of his body.",
    "phase": "slide"
  },
  "rise-reach": {
    "parent": "flow-push-up",
    "choice": "Clear space at your face and reach up",
    "title": "One hand reaches up",
    "story": "He cups one hand at his mouth and reaches upward with the other as the debris slows to a stop.",
    "phase": "slide",
    "ending": "snow"
  },
  "rise-zero": {
    "parent": "flow-push-up",
    "choice": "3 seconds pass without a choice",
    "title": "Settling snow traps his arms",
    "story": "The roll pulls his arms in as the debris begins to settle.",
    "phase": "slide",
    "ending": "snow"
  },
  "edge-finish": {
    "parent": "flow-upright",
    "choice": "Keep working toward firm snow",
    "title": "He reaches firm snow",
    "story": "He reaches firm snow outside the flow. His phone is within reach.",
    "phase": "slide"
  },
  "edge-hold": {
    "parent": "flow-upright",
    "choice": "Keep your face clear as snow settles",
    "title": "Snow settles around his legs",
    "story": "He braces near firm snow and holds a hand at his mouth as debris slows around his legs.",
    "phase": "slide",
    "ending": "snow"
  },
  "edge-zero": {
    "parent": "flow-upright",
    "choice": "3 seconds pass without a choice",
    "title": "Snow rolls over him at the edge",
    "story": "A last clump rolls him near the edge. One arm is still near the surface as the slide stops.",
    "phase": "slide",
    "ending": "snow"
  },
  "edge-call": {
    "parent": "edge-finish",
    "choice": "Call ski patrol",
    "title": "Patrol reaches the shoulder",
    "story": "Patrol reaches him from safe access and checks his knee, mobility and the route down.",
    "phase": "slide"
  },
  "edge-walk": {
    "parent": "edge-call",
    "choice": "Patrol finds he can walk and the path is safe",
    "title": "Walks to base with patrol",
    "story": "Patrol accompanies him down a short, gentle service path outside the runout.",
    "phase": "slide",
    "ending": "patrol"
  },
  "edge-sled": {
    "parent": "edge-call",
    "choice": "Patrol finds he cannot walk down safely",
    "title": "Stretcher to base",
    "story": "Patrol uses a rescue toboggan to take him to the base first-aid station.",
    "phase": "slide",
    "ending": "patrol"
  },
  "gear-space": {
    "parent": "flow-sit",
    "choice": "Make space at your face",
    "title": "His hand makes space at his mouth",
    "story": "He cups a hand at his mouth before the debris settles and his arm becomes pinned.",
    "phase": "slide",
    "ending": "snow"
  },
  "gear-zero": {
    "parent": "flow-sit",
    "choice": "3 seconds pass without a choice",
    "title": "His hand is pinned",
    "story": "His hand becomes pinned away from his face as the debris stops.",
    "phase": "slide",
    "ending": "snow"
  },
  "slow-space": {
    "parent": "swept-timeout",
    "choice": "Make space at your face",
    "title": "His hand makes space at his mouth",
    "story": "He cups his free hand at his mouth before the snow holds it in place.",
    "phase": "slide",
    "ending": "snow"
  },
  "slow-zero": {
    "parent": "swept-timeout",
    "choice": "2 seconds pass without a choice",
    "title": "His arm is pinned",
    "story": "The flow slows with his arm held down in the debris.",
    "phase": "slide",
    "ending": "snow"
  },
  "snow-start": {
    "parent": null,
    "choice": "",
    "title": "The avalanche stops",
    "story": "The slide stops. Patrol is alerted to the avalanche. Where the skier came to rest determines what patrol can see and how big an area they need to search.",
    "phase": "burial"
  },
  "snow-pinned": {
    "parent": "snow-start",
    "choice": "Head and chest remain above snow",
    "title": "Face clear, legs pinned",
    "story": "Packed avalanche debris locks his legs in place. His head, chest and one arm stayed above the surface. He can reach the phone in his chest pocket.",
    "phase": "burial"
  },
  "snow-pin-call": {
    "parent": "snow-pinned",
    "choice": "Call ski patrol",
    "title": "Patrol digs him out",
    "story": "He reports his location. Patrol reaches him from safe access, digs out his legs, and assesses him at the scene.",
    "phase": "burial",
    "ending": "patrol"
  },
  "snow-shallow": {
    "parent": "snow-start",
    "choice": "Loose shallow cover at the edge",
    "title": "Shallow cover, one arm free",
    "story": "Loose snow covers part of his face, but he can breathe. One arm and a knee can still move. He can reach the loose snow but cannot reach his phone.",
    "phase": "burial"
  },
  "snow-shallow-self": {
    "parent": "snow-shallow",
    "choice": "Clear loose snow and wriggle free",
    "title": "He pulls himself out of the snow",
    "story": "He clears his face and frees his shoulder. With his knee still mobile, he works out of the loose edge and reports the slide from a stable spot.",
    "phase": "burial",
    "ending": "self"
  },
  "snow-shallow-signal": {
    "parent": "snow-shallow",
    "choice": "Clear your face and signal with your free hand",
    "title": "His glove is visible above the snow",
    "story": "He clears his mouth and lifts his free glove above the debris. Patrol can look for it as they approach.",
    "phase": "burial"
  },
  "snow-shallow-patrol": {
    "parent": "snow-shallow-signal",
    "choice": "Patrol reaches the visible glove",
    "title": "Patrol digs him out",
    "story": "The responders see his glove near the reported location. They dig him free, then check his breathing and injuries.",
    "phase": "burial",
    "ending": "patrol"
  },
  "snow-air": {
    "parent": "snow-start",
    "choice": "Full burial, a small air pocket",
    "title": "Fully buried with an air pocket",
    "story": "His head and chest are below the surface. The hand at his mouth left breathing space in this run. The settled debris holds his arms and legs.",
    "phase": "burial"
  },
  "snow-air-rescue": {
    "parent": "snow-air",
    "choice": "Survives",
    "title": "Patrol digs him out alive",
    "story": "The crew clears his airway and digs him out alive. Patrol provides first aid and transfers him to medical care. He survives.",
    "phase": "burial",
    "ending": "patrol"
  },
  "snow-air-fatal": {
    "parent": "snow-air",
    "choice": "Does not survive",
    "title": "Fatal burial",
    "story": "The crew finds him and clears his airway. He does not survive the burial.",
    "phase": "burial",
    "ending": "fatal"
  },
  "snow-full": {
    "parent": "snow-start",
    "choice": "Full burial, limbs immobilized",
    "title": "Fully buried without an air pocket",
    "story": "Snow covers his head and chest. There is no air pocket. His arms and legs are pinned, and he cannot reach his phone.",
    "phase": "burial"
  },
  "snow-full-rescue": {
    "parent": "snow-full",
    "choice": "Survives",
    "title": "Patrol digs him out alive",
    "story": "The crew clears his airway and digs him out alive. Patrol provides first aid and transfers him to medical care. He survives.",
    "phase": "burial",
    "ending": "patrol"
  },
  "snow-full-fatal": {
    "parent": "snow-full",
    "choice": "Does not survive",
    "title": "Fatal burial",
    "story": "The crew finds him and clears his airway. He does not survive the burial.",
    "phase": "burial",
    "ending": "fatal"
  }
};
