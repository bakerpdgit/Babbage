// What each visible solid is for. The first matching line decides.
//   name => solver parts   a moving or holding part, with the names it answers to
//   name = fixed           frames, bearings and guides that only stay still
//   name = trim            finish, lettering, card stock and vapour
//   name = ideal           a working part whose loss the solver cannot notice yet
// In a solver name * matches any text and $1 is a group of the pattern.
import {parts} from '../core/parts.js'

const AX='I|J|A|P|Q'
const rules={
engine:`
Bored plinth|Collars|Jaw guides|Drive supports|Selector guides|Guide shoes|Guide upright|Crossbar (feet|rivets) = fixed
Crossbars = fixed
Mill (guides|journals|uprights|wire bushes|bushes) = fixed
Reset (standard|bushes|brackets) = fixed
Finish (guides|standards|collars|cheeks) = fixed
Counter (rails|shoulders) = fixed
Compare (guide|bridge|slot|index) = fixed
Compare graduations|Figures = trim
Control (axles|standards|gantry|spring seats|buffer seats|frame|guides) = fixed
Pickup (feet|dog guides|elbows) = fixed
Decade (bearing plate|standards|shoe guides|key guides|zero rail) = fixed
unnamed plane = trim
unnamed .* = fixed
Split pinions|Sliding hubs|Clutch faces => clutch.*
Thrust necks|Thrust lips => groove.V* groove.I.* groove.J.* groove.A.* groove.P.*
Selector forks|Fork backs => fork.V* fork.I.* fork.J.* fork.A.* fork.P.*
Selector rods => rod.V* rod.I rod.J rod.A rod.P rod.upper
Selector heads => selector.V* selector.I selector.J selector.A selector.P selector.upper
Catch rails => catchRail.*
Zero catches => catch.*
Zero pins => zeroPin.*
Drawbars => drawbar.*
Drawbar spine => crosshead
Slip pads|Shoe cheeks|Shoe seats => shoe.*
Home jaws => homeJaw
Reversing (rack|shaft|pinion)|Rack heel => returnDrive
Drive key => drivePinion
(Store|Mill) rack (.*) => bridge.$2
Product rack (.*) => mill.upperRack.$1
Sign P = trim
Sign (.*) => clutch.$1.16
Mill (carry rings|split sectors|cranks|crank pins|couplers|coupler sleeves) => mill.sector.*
Mill warning pins => mill.pin.*
Mill (followers|feeler arms) => mill.probe.* mill.warning.*
Mill warnings => mill.warning.*
Mill wires => mill.wire.*
Mill bridges => mill.bridge.*
Mill lifting pieces => mill.wire.* mill.lift
Mill (keys|key caps|carriers) => mill.key.*
Mill bail => mill.bail
Mill relay => mill.relay
Mill upper (drive rack|pinion|shaft|spine) => mill.upperDrive
Mill upper bars => mill.upperBar.* mill.upperDrive
Mill upper shoes => mill.upperShoe.*
Index strokes = trim
Reset pins => reset.pin.*
Reset combs => reset.P reset.upper
Reset blades => reset.blade.P.*
Reset tongues => reset.blade.Q.*
Reset stems => limit.cap
Reset Q links => reset.Q
Reset caps => train.cap*
Reset flags => limit.cap limit.trip
Reset keepers => limit.keeper
Reset strikers => limit.P limit.A
Finish probes => finish.I finish.J finish.P finish.Q
Finish heels => rear.lift.I rear.lift.J rear.lift.P rear.lift.Q
Finish slides => rear.pawl.I rear.pawl.J rear.pawl.P rear.pawl.Q
Finish clamps => rear.brake.I rear.brake.J rear.brake.P rear.brake.Q
Finish zero fingers|Finish flags => finish.zero.*
Finish stops => finish.stop
Counter heads|Counter feelers => counter.zero counter.nine
Counter slides => counter.head
Counter clamps => counter.clamp
Counter bolt => counter.bolt
Counter pins => counter.Q.*
Counter forks|Counter backs => fork.Q.*
Counter (necks|caps) => groove.Q.*
Counter rod => rod.Q
Compare (snails|feelers) => compare.0.* compare.1.* compare.2.* compare.3.*
Compare bails => compare.left compare.right
Compare shoes => compare.drive
Compare (zero stop) => compare.zero
Compare (pivot|hub) => compare.pivot
Compare pin => compare.pin
Compare (pointer|scale) => train.pointer
Compare clamp => compare.clamp
Control runs|Control wraps => cable.*
Control sheaves => pulley.*
Control adjusters => adjuster.*
Control tension springs => tensioner.*
Control return springs => spring.*
Control slides|Control arms => control.link.* route.shuttle
Control main spindle => control.shaft
Control shaft sleeves => drive.input
Control pack faces => route.pack
Control (clutch faces|clutch neck) => drive.collar drive.fork
Control buffer springs => buffer.seat.* buffer.blade.*
Control (plungers|interposers) => drive.I drive.J
Control cam (.*) => control.cam.$1
Control knife (.*) => control.follower.$1
Control drum => drive.index
Pickup studs => pickup.stud.*
Pickup dogs|Pickup tangs => pickup.dog.*
Pickup (fans|heels) => pickup.fan.*
Pickup tongues => pickup.tongue.*
Pickup pushrods => pickup.pushrod.*
Pickup gate => pickup.gate
Pickup clamp => pickup.clamp
Decade lift rack => decade.rack
Decade pinion => decade.pinion
Decade spindle => decade.shaft
Decade (driven plate|driver|input) => decade.clutch
Decade keys => decade.key.*
Decade carrier => decade.carrier
Decade (index teeth|bolt) => decade.bolt
Decade (shoes|fans|heels) => decade.shoe.*
Decade stop rods => decade.shoe.*
Decade return bail => decade.bail
Decade (lock teeth|lock comb) => decade.lock
`,
steam:`
Foundation|Front bed|Edge|Engine sole|Stanchion( base)?|Plate( support)?|Bearing foot|Bearing pedestal|Bearing lip|Bearing flange|Deck bearing|Standard( foot)?|Port block|Trunnion|Index (foot|case)|Boiler shoe|Dome seat|Gauge case|Valve guide|Guide post = fixed
Bright tyre|Rim pinstripe|Boss shoulder|Spoke ferrule|Rivet|Graduation|Index mark|Boiler (hoop|trim)|Crown stud|Bezel|Porcelain|Gauge tick|Vapour|Exhaust( rim)?|Lock nut|Wrist nut|Band = trim
Flywheel tyre|Cast spoke|Spoke heel|Keyed boss => steam.flywheel
Web|Crank heel|Pin end|Wrist pin => steam.crank
Big end|Piston rod|Piston|Bore|Gland|Packing|Cylinder head|Pivot block => steam.rearRod steam.frontRod
Feed => steam.manifold
Journal => steam.shaft
Output quill => steam.spindle
Main bearing => steam.bearings
Drive cone|Driven cone => steam.cones
Index output => steam.indexer
Copper shell|Crown|Steam dome|Cap|Steam pipe|Branch|Regulator body|Plug|Lever|Grip => steam.regulator steam.manifold
Hand = trim
Relief spring => train.valveSpring
Valve seat => train.seat
Valve (disc|stem|button) => train.valve
`,
train:`
Cam (bed|pedestal .*)|Follower standard .*|Spring rail|Guide rail|Rail tie|Ferrule .*|Jaw .*|Fence (shoe .*|support)|Keeper ear .*|Stop (guide|bracket) .* = fixed
Control extension => train.shaft
Cam bearing .* => train.bearing
Lobe (.*) => train.cam.$1
(Knife|Yoke|Input) (.*) => train.shoe.$2
(Return) (.*) => train.return.$2
Buffer (.*) => train.buffer.$1
Spacer close => train.shoe.close
Button close => train.line.close
(Spacer|Button) (.*) => train.gate.$2
Pointer point => train.pointer
(Tube|Core|Signal) (cap.) => train.$2
(Tube|Core|Signal) (bell.|sense.) => train.$2
(Tube|Core) (.*) => train.line.$2
Reader head (.*)|Reader spring (.*)|Reader (.*) => train.sense*
Detent sense(.)|Receiver sense(.)-?\\d* => train.receiver*
Nine (tab|fence) => train.fence
Cutoff (body|stem) => train.valve
Trip (dog|slide) => train.dog
`,
heads:`
Reduction case|Cam bed trim|Post .*|Foot .*|Web .*|Bail . bearing|Bank . cheek|Pin guide|Clamp roof|Pin roof|. bush|. plate|. angle box = fixed
Bank . mark|. mark = trim
Head flexible shaft => heads.takeoff
Reader shaft => heads.shaft
Journal .* => heads.bearings
Bank (.) (spindle|drum) => heads.drum.scan$1
Bank (.) cord => heads.cord.scan$1
Bank (.) fork .* => heads.scan
Bail . (stem|plunger|cup|pad|nose) => heads.bail.*
Bail . spring => heads.centering
Clamp (ram|shoe) => heads.brake
Pin (ram|fork|lug) => heads.pin
(J|Q) (spindle|drum) => heads.drum.$1
(J|Q) (cord|anchor|input) => heads.cord.$1
(J|Q) (spline|sleeve|bridge|elbow) => heads.carrier.$1
(J|Q) tape .* => heads.rod.$1.*
(J|Q) locking bar => heads.pawl.$1
`,
rear:`
Rear (bed|pillar .*|web .*)|Release (bush|post .*|ear .*)|. guide|. lock case|. clamp tie|Zero (box|bridge) = fixed
Barring rim|Grip .* => train.rim
Release rod|Trip pin|Rearm knob => train.tripPin
Pin seat => train.pinGuide
Release spring => train.pinSpring
Rear flexible shaft => rear.flex
Rear shaft => rear.shaft
Rear journal .* => rear.journals
(.) (push rod|elbow|ram|cup|point) => rear.lift.$1
(.) buffer => rear.spring.$1.*
(.) clamp (rod|tongue) => rear.brake.$1
Zero (elbow|connection|draw|spine) => rear.lift.A
Brake (bridge|return|rod) => rear.brake.A
Zero (\\d+) spring => rear.spring.A.$1
Zero (\\d+) (arm|nose|slide|tab) => finish.zero.$1
Zero (\\d+) brake => rear.brake.A
`,
drive:`
Tower .*|Cross tie .*|Standard .*|Pedestal .*|Rail|Foot .*|Guide .*|Rail foot .*|Step post .*|Receiver (foot .*|stand)|Clutch (post|mounting|web)|Upright|(Lower|Upper) (stay|tie|post)|Guide web = fixed
Auxiliary (foot|stay)|Winder (rail|stay)|Rack (bed|leg) .*|Arbor (bush|stay|column|foot) .*|(Tray|Clamp|Lift) (support|stay)|Mount .* = fixed
Gauge (standard|foot|leg) .*|Gauge (saddle|cap|bed|spine|bracket|post)|Gauge (way|\\d guide) .*|Search (rail|web)|Reference (bed|post|web)|Signal bearing .* = fixed
Knife (guide|tie) .*|Gate (gland|support) .*|Knife (rail|post|hanger)|Actuator (lintel|leg|strut|pillar|sill)|Actuator (guide|tie) .*|Bias (bush|support|foot) .* = fixed
Lock (bracket|gantry|strut .*|tie .*|hanger .*|bush .*|ear .*|foot .*)|Gantry bush .*|Stem tie .*|Proof (arm|post) .*|Draw bush|Tongue (bush|foot|rail|keeper) = fixed
Rocker (pedestal|post( .*)?|bearing( .*)?|upright|sole|rail)|Pilot line (rack|rise|foot)|Amplifier (rail|lintel|post|rise|guide .*|strut .*)|(Reducer stay|Setting bush|Setting tie) .* = fixed
Bail (support|post|mounting|brace|stake|sole)|Fence foot .*|Clutch (standard|foot|tie|cheek .*)|Pin support|Key (bush|tie) .*|Pilot (bed|standard|foot|cap|back|sill|bush .*)|Outlet (bush|tie) .*|Outlet (rack|stay) = fixed
Reference (stop guide .*|tie)|Zero (abutment|tie)|Selected bearing stay|Rear support|Reel (post|bush .*)|Origin tie|Bearing (plate|step|block)|Gauge bearing .* = fixed
Differential|Case (extension|upright|standard|head|return|brace)|Headstock.*|Front (bush|stay) .*|Sun bush .*|Retaining post .*|Gate guide .*|Runner .*|Rocker (bearing|mounting|bracket).*|Fixed chuck .*|Moving chuck .*|Transom|Lift (arm|bridge)|Slot cheek|Socket (stay|post) = fixed
Plate witness|Winder mark .*|Reel stud .*|Carrier mark .* = trim
Bail (rocker .*|pivot|roller|follower|strap) => barrel.tappet
Bail line => barrel.tap.cable
Rod spring .*|Fence spring .* => barrel.fenceSpring barrel.outletReturn.*
Fence (abutment|neck) .* => barrel.fenceSpring
Fork (ring|bar) .* => barrel.forkRing.*
Clutch (bridge|stud|dog|pivot|lip .*) => barrel.clutchYoke
Clutch (input|end) => barrel.clutchBeam
Bank (pick|end|cable) .* => barrel.bankPull.*
Key pickup (.)|Key (lifter|line) (.) => barrel.key.*
Entry pin (.*) => barrel.entryPin.$1
Pilot (fence) => barrel.distributor
Distributor toe => barrel.tappet
Pilot shoe .*|Pickup (sign|order|counter|decade|guard|minus)|Counter (tab|blade)|Trip (toe|tail) .*|Home pilot|Early pilot|Home collar|Early collar => barrel.pilot.*
Pilot extension (.*)|Pilot (sign|order|counter|decade|width|guard|minus|entry|advance|service) => barrel.pilot.*
Outlet (line )?(\\d) => barrel.signal.$2
Outlet cap (\\d) => barrel.outletReturn.$1
Search (crossbar|core .*|socket .*) => barrel.search
Reference stop( nose| cushion .*)? => barrel.reference barrel.zeroBuffer
Reference return => barrel.gaugeReturn
Input wire origin => barrel.gauge.0
Input wire selected => barrel.selectedLine
Input wire zero => barrel.reference
Cord (origin|selected|zero)|Input spindle (.*)|Reel (.*) => barrel.reel.*
Winding gear .* => barrel.differential
Sun shaft (datum|shoe)\\.(.) => barrel.$1.sun$2
Sun (datum|shoe)\\.(.) => barrel.$1.sun$2
Change (datum|shoe)\\.(.)\\..* => barrel.$1.change$2
Clutch( flange)? (datum|shoe)\\..* => barrel.pitchSleeve
Planet( pin)? (datum|shoe)\\.(.) => barrel.$2.planet$3
Carrier( arm)? (datum|shoe).* => barrel.$2.carrier
(Payout|Cord out) datum => barrel.datumLine
(Payout|Cord out) shoe => barrel.shoeLine
(Output wire|Anvil) .* => barrel.differential
Code slide (.*) => barrel.slide.$1
Land .* => barrel.slide.*
Retainer => barrel.retainer
Bail (\\d|back) => barrel.bail
(Fence|Crook|Shank|Toe) .*|Tooth .*|Lug .* => barrel.fence.*
Dog .* => barrel.gate
Command.* => barrel.fence.*
Selector rail .*|Bank (rod|pivot|input|output|lift|beam) .*|Rocker (early|late|neck).* => barrel.bank.*
Gate (stem|foot|roof|sill|web) .* => barrel.gate.*
Trunnion|Wrist => barrel.trunnion
Input pin => barrel.inputPin
Walking beam|(Short|Long) lip .* => barrel.beam
Vertical way .*|Lift way .*|Lift (hanger|heel) => barrel.crosshead
Pickup( head)? => barrel.pickup
Travelling shoe => barrel.crossSlide
Moving datum|Scale .* => barrel.scale
Slot .* => barrel.crosshead
Socket fork|Core fork => barrel.receiver.fork
Takeoff => barrel.takeoff
Camshaft => barrel.camshaft
Journal .* => barrel.journals
Cam (.*) => barrel.cam.$1
Knife (.*) => barrel.knife.$1
(Seat|Follower) (.*\\..*) => barrel.knife.$2
Spring (.*\\..*) => barrel.spring.$1
(Spacer|Cheek) (.*\\..*) => barrel.gate.$2
Yoke (.*) => barrel.yoke.$1
Step .* => barrel.step.*
(Input|Ferrule|Line|Core|Socket) (fork|comb|bolt|clutch) => barrel.cable.$2
(Bush|Drawbar|Button|Return) (comb|bolt)|Bolt heel => barrel.receiver.*
Plate|Face plug => barrel.plate
Bridge|Pad .* => barrel.forkBox
Spindle => barrel.spindle
Roller => barrel.roller
Tine .*|Ratio slide => barrel.receiver.fork
Thrust .* => barrel.crown
Extension axle|Auxiliary journal => barrel.shaft barrel.journals
Timing (.*) => barrel.profile.$1
(Stylus|Plunger) (.*) => barrel.stylus.$2
Rack heel (.*)|Rack (.*) => barrel.rack.*
(Pinion|Driver|Arbor) (.*)\\.\\d => barrel.spur*.$2
Winder (.*) => barrel.winder.$1
Cord (tray|clamp|lift|ordinary|conditional) => barrel.line.$1
Tray core => barrel.trayLink
Clamp (core|shoe) => barrel.clampLink
Bail (core|tongue|seat) => barrel.bailLink
Address .* => barrel.slide.* barrel.gauge.*
Branch slide => barrel.branch
Gauge \\d (nose|cushion .*) => barrel.gaugeBuffer.*
Gauge (\\d) => barrel.gauge.$1
Gauge rod .* => barrel.gauge.*
Gauge return .*|Spring button .* => barrel.gaugeReturn
Branch finger (\\d)|Dog socket (\\d) => barrel.signal.*
Signal( rail)? (\\d) => barrel.signal.$2
Pilot cam (.*) => barrel.$1.cam
Pilot (knife|stem) (press|tap|lock)(\\d) => barrel.$2$3.knife
(Pilot gate|Gate pull|Gate tail|Gate cable) (.*) => barrel.$2.spacer
Bias (strand|stop|coil) (.*) => barrel.bias.$2
Lock lever (\\d) .* => barrel.lock$1.lever
Lock (input|fork|tee) (\\d) => barrel.lock$2.crosshead
Lock (output|drop|cap|core|line) (\\d) => barrel.lock$2.line
Lock pivot (\\d) => barrel.lock$1.lever
Rocker pivot (\\d) => barrel.lock$1.rocker
Lock rocker (\\d) .*|Rocker pin (\\d)\\..* => barrel.lock*.rocker
Lock ram (\\d) => barrel.lock$1.line
Lock (stem|driver) (\\d) => barrel.lock$2.driver
Lock (arm|bail|crank) (\\d) => barrel.lock$2.bail
Lock (\\d) -?1 => barrel.lock$1.blade.*
Lock head (\\d) .* => barrel.lock$1.blade.*
Lock leaf (\\d) .* => barrel.lock$1.leaf.*
Lock spring (\\d) .* => barrel.lock$1.spring.*
Proof (bar|pin) .* => barrel.proofBar.*
Proof (beam .*|output|clip) => barrel.proofBeam
Tongue (draw|line|core)|Draw seat => barrel.tongueLine
Lock tongue => barrel.tongue
Tongue spring => barrel.tongueSpring
Actuator (head|core) (press|tap|lock\\d) => barrel.$2.crosshead
Actuator spring (press|tap|lock\\d) => barrel.$1.return
Distributor drive => barrel.press.cable
Bail drive => barrel.tap.cable
Rocker (drawbar|cord) => barrel.hinge
(Reducer .*|Heel|Ankle|Heel pin|Ratio pin) (\\w+)( lip.*| cap)? => barrel.socket.*
Slider (.*) => barrel.slider.$1
Setting .* => barrel.slider.*
Amplifier .* => barrel.rocker.*
Reducer .* => barrel.socket.*
Pilot line .* => barrel.pilot.*
`,
outputs:`
. (standard|table)|(Direct|Reverse) (cheek .*|riser|table)|Rocker (arbor|foot|bracket|brace|mount|hanger)|. sleeve|Zero sleeve|Beam (slide .*|tie|hanger)|Bar guide .*|Front cheek .* = fixed
(I|J) (takeoff|shoe|head|beam stud|signal) => output.$1
P (takeoff|conduit) => output.guard.P
Q (takeoff|conduit) => output.guard.Q
Direct (yoke|pin) => output.direct
Reverse (yoke|pin) => output.reverse
Reversing rocker => output.fork
Sign beam|Beam button => output.beam
Beam pivot => output.pivot
Decision bar|Bar shoe .* => output.bar
Toe (.*) => output.toe.$1
Zero signal|Zero (receiver|piston|flag) => output.zeroLine
(round|minus) latch => output.$1Trip
(round|minus) (output|core) => output.$1Core
(round|minus) lug => output.$1Lug
(round|minus) receiver => output.$1Trip output.selector
(P|Q) (receiver|piston|flag) => output.line.$1
(I|J) (receiver|piston|flag) => output.signLine
`,
routing:`
Index saddle|(Sign|Order) (land|way .*) = fixed
Q outrigger => selector.Q
(Sign|Order) mark .* = trim
(Left|Right) .* => route.left route.right
Index pilot.* => route.index
Datum .* => route.datum
Sign dog => route.sign
Order dog => route.dog
(.*) clutch (core|cable) => route.line.$1
`,
limits:`
Limit (pin|post .*|shelf|shelf arm|floor .*|rib .*|hanger .*|ledge .*|stand .*|guide .*|ferrule .*|line .*|arm .*) = fixed
Limit bail => train.feelBail
Limit push => train.shoe.feel
Limit feeler spring (.*) => train.feelSpring.$1
Limit feeler (.*) => train.feeler.$1
Limit (rod|slot) (.*) => train.gate.$2
Limit plate width => train.receiverP
Limit plate quotient => train.receiverA
Limit key spring (.*) => train.limitSpring.$1
Limit key rod (.*) => train.limitLine.$1
Limit key (.*) => train.limitKey.$1
Limit (pin|wire) (.*) => train.limitLine.$2
`,
spacers:`
Spacer frame .*|Finger rod .*|Bail way .*|Bail bearing .* = fixed
Timing disc (.*) => spacers.cam.$1
Finger (.*) => spacers.finger.$1
Plunger spring (.*) => spacers.spring.$1
Plunger (.*) => spacers.plunger.$1
Rail spring (.*) => spacers.railSpring.$1
Rail (.*) => spacers.rail.$1
Bail cam (.*) => spacers.cam.$1
Bail lever (.*) => spacers.lever.$1
Bail plate (.*) => spacers.plate.$1
Bail spring (.*) => spacers.bailSpring.$1
`,
address:`
Bar (\\S+)|Bar (lug|cage) (\\S+)|Bar eye (\\S+) .* => address.bar.*
Ratchet tooth .*|Hold tooth .* => address.bar.turns
Bar spring (.*) => address.barSpring.$1
Plate (\\d+)|Lug (\\d+) => address.plate.*
Lug spring (.*) => address.plate.$1
Plate spring (.*) => address.plateSpring.$1
Selector cap V(\\d+) => selector.V$1
Press (bar|foot .*) => address.pressBar
Press (shaft|arm .*|pin .*|link .*)|Dog .* => address.pressBail
Bail .* => address.bail
Hold (hub|arm|pad|fork .*) => address.pressBail
Restore (lug|finger .*|slide|spring lug)|Lug (hook|lip|tail) => address.restoreLug
Restore spring => address.restoreLug
End arm nmBail .* => address.bail
End arm adBail .* => address.bail
End arm stPress .* => address.pressBail
Wire button (code\\.|)(\\d) => address.line.$2
Wire (code\\.|)(\\d) => address.line.$2
Wire (button )?(tens|units) => address.line.$2
Wire (button )?(nmBail|adBail|stPress|stHold) => cards.rod.$2
Wire (button )?(index|feeler)|Wire (lever|hold) => address.follower
Wire restore => address.line.5
Kick (pawl) => address.pawl
Hold pawl( ear)? => address.pawl
Kick .*|Crank (post|upper arm|lower arm|pin) => address.kick
Index snail => address.snail
Index (feeler|lever.*|fork .*|pin|yoke)|Feeler (collar|bridge|fork .*|pin|yoke|spring|arm .*) => address.follower
Carriage block|Pawl (post|beam|cap|cheek .*) => address.rack.word
Home spring => address.homeSpring
Carriage pawl .*|Pawl hook .*|Pawl spring .* => address.pawl.word
Step bar( stop)?|Step spring => address.rack.word
Keeper bar => address.rack.word
Trip (bar .*|bridge) => address.homeTrip
Feeler comb|Comb .*|Feel (bar|spring .*) => cards.rod.adFeel
Feeler (\\d+)|Feeler (lug|shoulder|head|coil) (\\d) => address.feeler.*
Code rail (.*)|Wire rail\\.(.*) => address.line.*
Wire adStep.end => cards.rod.adStep
Wire adFeel.end => cards.rod.adFeel
Wire varTrip.end => address.homeTrip
Wire nmStops.end => cards.rod.nmStops
Stop (upright .*|base|head|post|ferrules|rest .*)|Bank (lug|bush .*)|Top bush => number.bank
Bank spring => cards.spring.nmStops
Stop (pinion|spur|sleeve) (.*) => number.pinion.$2
Stop bar (.*) => number.stop.$1
Stop (slide|wire|tail) (.*) => number.line.$2
Wire slide\\.(.*) => number.line.*
Sheath (code .*|slide .*) = fixed
Sheath .* = fixed
Selector frame .*|Plate comb .*|Spring (rail|stop .*)|Rear rail|Front plate( arm)?|Line plate( arm)?|Index plate.*|Left plate( arm)? = fixed
Ferrule .*|Shaft (hanger|collar)|Restore (guide|stop.*)|Crank (bracket|bush)|Hold pawl post = fixed
Feeler (post|foot|guide.*|stop|bush|rest|plate.*)|Lever bracket|Carriage (leg|foot|beam|post|arm|rod) .* = fixed
Step (bearing|cheek|ferrule).*|Trip (post|rest|ferrule).*|Feel (rod.*|ferrule.*)|Rail .* = fixed
Annex|Bank (way|ferrule).*|Way block .*|Top way|Gantry .*|Line post|Slide ferrule.* = fixed
`,
cards:`
Line (hanger|arm|ferrule) .* = fixed
Line (pin|fork|bridge|core) (\\S*)( .*)? => cards.rod.$2
(Press sector|Trip (pin|rod|riser) press|Press catch.*) pins => cards.catch.pins
Post .*|Post foot .*|Bed (arm|rail) .*|Standard .*|Web .*|Hanger .*|Pivot bush .*|Gate (guide|strap|rest) .*|Reverse groove .*|Rail anchor arm|Rail catch (strap .*|rest|anchor)|Press catch (strap .*|rest)|Index (bush|hanger) .*|Press (catch guide|guide .*)|Rail spring seat .* = fixed
Journal .* => cards.journals
Card flexible shaft|Card spur .* => cards.takeoff
Card shaft => cards.shaft
Cam (.*) => cards.cam.$1
(Knife|Seat|Tappet|Foot|Button) (\\S*) => cards.tappet.$2
Clevis (\\S*) .*|Input pin (\\S*) => cards.tappet.*
Tappet spring (.*) => cards.spring.$1
Pivot (.*)|Hub (.*) => cards.lever.*
(Input|Output) (arm|stop) (\\S*)( .*)? => cards.lever.$3
Gate bar (.*) => cards.gate.$1
Spacer (finger )?(\\S*)( .*)? => cards.spacer.$2
(Detent|Press) (rod|pin|fork|post|tongue) .* => cards.rod.*
(Release|Reset) (rod|arm|pin|foot|bridge|fork .*) => cards.rod.op$1
Rail (rod|foot|pin) (.*) => cards.rod.$2
Rail collar|Rail catch.*|Trip (rod|pin|riser) rail => cards.catch.rail
Rail spring .* => cards.spring.rail*
Order lug (.*) => supervisor.line.$1
Press (sector|catch.*)|Trip (rod|pin|riser) press => cards.catch.press
Crosshead .*|Rack lug .* => cards.rod.*ndex
Rack (tooth )?(\\S*)( .*)? => cards.rack.$2
(Pinion|Pawl) (.*) => cards.pawl.$2
Ratchet .*|Index axle .* => cards.ratchet.*
Sprocket .*|Ladder link .*|Prism coupling .* => cards.chain.*
Reverse .* => cards.reverse
`,
backing:`
Gear (rail|wall) .*|.* (bush|way|guide|post|arm trip|arm pawls)( -?[\\d.]+)?|Channel (?!spring).*|Ferrule .*|Hook (guide|ferrules|arm.*|bracket)|Sheath .* = fixed
Lever holder|Click (bush|arm|seat)|Run (bush.*|spring seat)|Rocker axle|Latch lever pivot|Zero ferrule .*|Reverse ferrule arm|Lifter (ferrule .*|hanger)|Valve (cheek.*|ferrule arm|pivot)|Reversing foot.* = fixed
(Halt|Sweep) bar stop .* = fixed
Judge bar.* => backing.judgeBar
Landing bar.* => backing.landBar
Nose (lip|keeper|tongue|block|stud) (\\S+).* => backing.nose.$2
Nose (\\S+) => backing.nose.$1
Channel spring (.*) => backing.nose.$1
Hook (\\S+ )?print => supervisor.wire.print
Hook (bead|collar|cage|cap|spring|wire) (.*) => backing.line.$2
Hook (\\S+) => backing.line.$1
Run-up latch|Latch (lug|hook|arm|roller) => backing.latch
Thrust pin (.*)|Pin (head|ring|spring) (.*) => backing.pin.*
Latch lever.*|Latch button => backing.latchLever
Latch click|Click (stem|spring) => backing.latchClick
Wedge arm|Reset wedge => backing.wedge
Rocker .*|Landing (arm|pad) .*|Reverse fork .* => backing.rocker
Run (click|stem|spring) => backing.runClick
Halt bar.* => backing.haltBar
Sweep bar.* => backing.sweepBar
Home (plate|home|stop|spring) => backing.pin.home
Wire home.* => backing.line.home
Zero clip|Wire (latch|zero) => backing.line.latch
Reverse button|Wire reverse.*|Reversing .* => backing.reverseLine
Lifter .* => backing.lifter
Wire pawls.* => backing.line.pawls
Wire trip.*|Valve button => backing.line.trip
Wire (.*) => backing.line.$1
Stop valve .*|Valve .* => backing.valve
`,
printer:`
Printer (post|foot|beam).*|Way .*|Pawl (arm|cheek .*)|Ferrule .*|Carriage ferrule|Sheath .* = fixed
Type bar (.*)|Types (.*) => print.type.*
Anvil => print.anvil
Point.* => print.point
Carriage (plate|post|bush|lug).*|Detent (cheek|post).* => print.carriage
Carriage spring 321.* => print.spring.0
Carriage spring .* => print.spring.1
Carriage core => print.line
Platen.* => print.platen
Paper ratchet => print.ratchet
Paper pawl|Pawl shoulder => print.pawl
Pawl spring => print.pawlSpring
Paper detent|Detent shoulder => print.detent
Detent spring => print.detentSpring
Paper (roll|spool)( .*)? => print.$1.paper
Cloth (roll|spool)( .*)? => print.$1.cloth
Paper cord => print.cord.paper
Cloth cord => print.cord.cloth
Paper => print.paper
Inked cloth => print.cloth
`,
countdown:`
Count (post|arm|bar|plate|rail|line|cheek|stop) .*|Count bar|Count rail|Count click (post|hood|pin) .* = fixed
Count rocker (bearing|foot) .*|Count feeler (block|plate)|Count digit bush|Count (decade|signs|blade|dog) (plate|arm|post|foot) = fixed
Count comb (bracket|cheek|plate) = fixed
Count comb mark = trim
Count (notch|notch foot) => route.dog
Count cam (.*) => count.cam.$1
Count tappet spring (.*) => count.spring.$1
Count (knife|tappet|tappet collar|tappet head) (decade|row|place) => count.tappet.$2
Count (foot|ear|guide|rest) step (.*) => count.pawl.$2
Count (foot|ear|guide|rest) clear (.*) => count.riser.$2
Count pawl spring (.*) => count.pawlSpring.$1
Count pawl (lug |pin )?(.*) => count.pawl.$2
Count riser (.*) => count.riser.$1
Count (spacer|stem|shoe) (step|clear) (.*) => count.$2.$3
Count tail collar .* => count.step.row
Count tail plate => count.step.place
Count tail (row|place) => count.step.$1
Count button => count.clear.place
Count return spring (.*) => count.returnSpring.$1
Count return (step|clear) (.*) => count.back.$1.$2
Count click spring (.*) => count.clickSpring.$1
Count click (bar )?(.*) => count.click.$2
Count end pin (.*) => count.pin.$1
Count comb (arbor|wheel|drum) => count.comb.drum
Count comb (cord|spring) => count.comb.$1
Count (arbor|wheel|drum) (.*) => count.wheel.$2
Count rocker cap => count.rocker.place
Count (near arm|far arm|tail arm|home arm|rocker) (row|place) => count.rocker.$2
Count finger (place|hub) => count.finger
Count finger spring => count.fingerSpring
Count feeler spring (.*) => count.feelerSpring.$1
Count feeler (wire|button) (.*) => count.wire.$2
Count feeler (lug |bridge |lip )?(.*) => count.feeler.$2
Count shoulder (.*) => count.feeler.$1
Count key spring (I|width) \\d => count.wireSpring.$1
Count bead spring (.*) => count.stopSpring.$1
Count bead (wire )?wire\\.I\\.scan => count.wire.I
Count (cord|bead wire|bead) (.*) => count.cord.$2
Count buffer (.*) => count.buffer.$1
Count blade pin => count.wire.digit
Count pin collar => count.wire.order
Count pin (\\S+)( \\d)? => count.wire.$1
Count (wire|cup|key) (.*) => count.wire.$2
`,
keys:`
Key comb .*|Key spring (bar|shelf|post)|Key (bracket|guide|ferrule|line) .*|Pack (bracket|way|spring seat) = fixed
Key spring port .* => keys.spring.port
Key (blade|beam|arm|spring) (.*) => keys.$1.$2
Key (pin|tip|horn tip|horn) (.*) => keys.wire.$2
Pack (pin|tip) => keys.wire.pack
Pack (beam|spring) => keys.$1.pack
`,
supervisor:`
Supervisor plate .*|Spring bar|Printer shelf .*|Rail (bar|comb) .*|Lever rod|Bail (guide|strap|arm|cheek) .*|Bolt (rail|sill|arm .*|web .*)|Rack (bed|tie) .*|Reverse (guide|arm|post) .* = fixed
Order (ferrule|line) .*|Order comb.*|(Land|Read) strap|Order shelf|Shelf .*|Comb order .*|Port strap .*|Key (cheek .*|plate|stand.*)|Slide (sill|bush .*)|Hold (ferrule bar|lip .*|post|arm) = fixed
Reverse far .*|Run (feeler bush|bush arm|ferrule strap)|Home (feeler bush|bush foot|ferrule foot)|Number ferrule arm|End (guide|arm) .*|Deck (bed|post|arm)|Bolt ferrule bar|Command (block|post) .* = fixed
Command (comb .*|arm .*|bed) = fixed
Mill (ferrule|plate|roof|sill|arm|line) .* = fixed
Mill (wire|feeler|button|plunger|key) (.*) => command.line.$2
Mill spring (.*) => command.return.$1
Drive (sprocket|link) .* => supervisor.chain
Supervisor shaft => supervisor.shaft
Supervisor cam (.*) => supervisor.cam.$1
Cradle .*|Drum bearing .*|Finger horn .*|Horn foot .*|Finger pin => supervisor.lever.cradle
Drum (shaft|barrel)|Ring .* => supervisor.drum
Stud ([^.]*)\\.(\\d+) => supervisor.stud.$2.$1
Finger bolt (.*) => supervisor.bolt.$1
Finger bail|Bail (riser|tooth .*) => supervisor.bail
Finger \\S+ (.*) => supervisor.finger.$1
Bail pin|Hold button => supervisor.bailPin
Bail .* => supervisor.lever.finger
Clamp .* => supervisor.lever.clamp
Index .* => supervisor.lever.index
Rail spring (.*) => supervisor.railSpring.$1
Plate spring (.*) => supervisor.plateSpring.$1
Rail cap card => supervisor.line.card
Rail (collar )?(.*) => supervisor.rail.$2
Rack (pin )?(.*) => supervisor.rack.$2
Supervisor tooth (\\S+) .* => supervisor.rack.$1
Pinion shoe (.*) => supervisor.shoe.$1
Reverse spring => supervisor.reverseSpring
Reverse .* => supervisor.reverse
Read yoke => supervisor.line.read
Comb (bridge|leg .*) => supervisor.line.clearP
Port pin (.*) => supervisor.line.$1
Pilot \\S+ (-?1 )?(mill|entry) => supervisor.line.$2
Order wire (run|more|print|long|divide|sweep)\\..* => supervisor.wire.$1
Order wire mill\\.key|Order wire home\\..* => supervisor.wire.mill
Order wire deck\\..* => supervisor.wire.number
Order wire ([^.]*)\\..* => supervisor.line.$1
Key bar spring (\\S+) .* => supervisor.barSpring.$1
Key bar (guide )?(hold|reverse).* => supervisor.bar.$2
Key spring (.*) => supervisor.keySpring.$1
Return spring (.*) => supervisor.spring.$1
Key (beam|roller \\S+|slide|lug) (.*) => supervisor.beam.$2
Key yoke (.*) => supervisor.yoke.$1
Sweep yoke => supervisor.yoke.sweep
Run sector => supervisor.sector
Home disc => supervisor.homeDisc
Run spring => supervisor.feelSpring.run
Home feeler spring => supervisor.feelSpring.mill
Run .* => supervisor.feeler.run
Home .* => supervisor.feeler.mill
End .* => supervisor.endHook
Deck click => supervisor.deckClick
Deck click spring => supervisor.clickSpring
Deck spring => supervisor.deckSpring
Deck .* => supervisor.deck
Bolt spring (.*) => supervisor.boltSpring.$1
Command (rail|stem|pad) (.*) => command.rail.$2
Command spring (.*) => command.spring.$1
Command pin (.*) => command.line.$1
Command lug (\\d+) (.*) => command.lug.$1.$2
`,
press:`
Return cheek .*|Bearing .*|Lip .*|Variable upright .*|Guide .*|Bracket .*|Bridge .*|Slideway .*|Cheek .*|Spring bed|Post .*|Land .*|Registration guide = fixed
Pin guide => {bank}.guide
Relief .*|Prism cheek .*|Variable axle => {bank}.prism
Extraction plate => {bank}.withdrawal
Detent crosshead|Pilot .* => {bank}.detent
Slide .* => {bank}.drive
Keeper .* => {bank}.latch
Variable pins => {bank}.pin.*
Pin collars|Pin tails => {bank}.pin.*
Pin springs => {bank}.spring.*
Latch bar => operation.keeper
Return comb => operation.reset
Key (.*)|Dog (.*) => operation.key.*
Wing (.*) => operation.wing.$1
Output (.*) => operation.output.$1
Lift rail => number.rail
Stop (.*) => number.slide.$1
Weight (.*) => number.slide.$1
unnamed plane|unnamed extrude = trim
Return prism => {bank}.prism
Chain link (.*) => {bank}.link.$1
Reader (frame|stand) = fixed
`,
barrel:`
Post .*|Foot|Crown|Column .*|Sill|Lintel|Stanchion .*|Way .*|Guide .*|Shoe .*|Land .*|Cheek .* = fixed
Lower rim|Upper rim = trim
Lower spindle|Upper spindle|Bearing => barrel.shaft
Wheel|Tooth .* => barrel.index
Drum => barrel.drive
Stud (\\d+) (\\d+) => barrel.stud.$1.$2
Lug (.*) => barrel.lug.$1
Keeper => barrel.keeper
Yoke|Rail .*|Slide .* => barrel.comb
(Finger|Tail|Collar) (.*) => barrel.finger.$2
Spring .* => barrel.return
Bolt|Tab .* => barrel.bolt
(Extension|Riser|Bridge|Stop) (.*) => barrel.key.$2
`
}
// [CONCEIVED] Choices with no hardware at all. Each stage must shorten this.
export const decided=[
  ['Top place of P','Place 31 gets a figure only through a carry, and then the width limit stops the engine. Its clutch and rack clear the wheel afterwards, so no programme misses them. The units place never receives a carry, so its key and sector stay idle.','Every place is built alike.','core/mill.js'],
  ['Stops of P and Q when they lend to A','To hand a result to the accumulator, P or Q is read at the comb. The plunger of P or Q tells the solver which of them.','The wheels, racks and clutches of the stroke are drawn. No lever is drawn which holds the wheels of the other register.','core/command.js'],
  ['Last link of the countdown cords','Cords carry each count to a pin beside the decade comb and beside the heads. The solver sets the comb and the heads by the height of that pin.','The pins move by half a millimetre or one millimetre for each place, and the comb and heads by a whole pitch. The levers between them are not drawn.','core/countdown.js'],
  ['Latched readings of the Mill','The order, sign, guard digit and zero test pass from their probes to the next stroke as stored values.','The probes and latches are drawn and move. Some of the links between them are only names in the register.','core/command.js'],
  ['Rack crosshead','The shaft turns the drive pinion of the racks through a law of motion, not a drawn cam or crank.','Every rack, pinion and jaw that follows it is drawn and checked.','core/kinematics.js'],
  ['Forces','Parts are rigid, lines do not stretch, springs always return and nothing wears or slips.','The solver is kinematic. Friction, strength and inertia would need a different kind of model.','core/fault.js'],
  ['Pause, Step and Turbo','Pause holds the shaft at once. Step and Turbo turn it without boiler time.','These belong to the exhibit, not to the engine. Play uses the steam plant.','core/steam.js']
]

function table(text){
  return text.trim().split('\n').map(line=>{
    const at=line.search(/ (=>|=) /),name=new RegExp('^(?:'+line.slice(0,at)+')$'),arrow=line[at+2]==='>'
    const value=line.slice(at+(arrow?4:3)).trim()
    return {line,name,kind:arrow?'working':value,ids:arrow?value.split(' '):[],used:0}
  })
}
export const tables=Object.fromEntries(Object.entries(rules).map(([k,v])=>[k,table(v)]))
const matched=new Map()
export function matching(glob){
  if(!matched.has(glob)){
    const re=new RegExp('^'+glob.replace(/[.+?^()|[\]\\]/g,'\\$&').replaceAll('*','.*')+'$')
    matched.set(glob,[...parts].filter(id=>re.test(id)))
  }
  return matched.get(glob)
}
// The three presses share one table, with the bank filled in.
export function classify(group,name){
  const press=['operation','variable','number'].includes(group)
  const rows=tables[press||group==='readers'?'press':group]
  const row=rows?.find(r=>r.name.test(name))
  if(!row)return null
  row.used++
  const m=name.match(row.name)
  const ids=row.ids.map(id=>id.replace('{bank}',press?group:'*').replace(/\$(\d)/g,(_,k)=>m[k]??'*'))
  return {kind:row.kind,ids}
}

function label(o){
  if(o.name)return o.name
  return 'unnamed '+o.geometry.type.replace('Geometry','').toLowerCase()
}
// Every drawn solid with its mechanism. Batches count each copy.
export function solids(engine){
  const groups=new Map([[engine.readers.root,'readers'],[engine.readers.barrel.root,'barrel']])
  for(const k of ['steam','train','heads','rear','outputs','routing'])groups.set(engine[k].root,k)
  groups.set(engine.barrelDrive.root,'drive')
  groups.set(engine.cardDrive.root,'cards')
  groups.set(engine.address.root,'address')
  groups.set(engine.backing.root,'backing')
  groups.set(engine.supervisor.root,'supervisor')
  groups.set(engine.countdown.root,'countdown')
  groups.set(engine.keys.root,'keys')
  for(const k of ['heads','rear'])groups.set(engine[k].spacers.root,'spacers')
  groups.set(engine.train.limits.root,'limits')
  groups.set(engine.printer.root,'printer')
  for(const k of ['operation','variable','number'])groups.set(engine.readers[k].frame,k)
  const list=[]
  engine.root.traverse(o=>{
    if(!o.isMesh)return
    let g=o
    while(g&&!groups.has(g))g=g.parent
    list.push({group:groups.get(g)??'engine',name:label(o),count:o.isInstancedMesh?o.count:1})
  })
  return list
}
