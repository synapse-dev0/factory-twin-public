export const stages=[
 {name:'Nesting',input:'Part orders and sheet sizes',out:'Nested cutting layout',text:'Open Nesting study to compare reusable strips with different clearances and orientations. Apply a layout to trace the selected blank at the cutter.',steps:['Match orders to available stock','Rotate and place six profiles','Verify clearances and cutting paths'],metrics:[['Profiles','6'],['Part types','3']],devices:['Nesting console','Layout server','Plate storage system']},
 {name:'Cutting',input:'Steel plate and cutting paths',out:'Cut plate',text:'The cutting head traces the two bores before cutting the perimeter. The lifting head separates the finished plate from the remaining sheet.',steps:['Align the plate and cutting head','Cut internal holes before the outline','Lift the part and sort the offcut'],metrics:[['Cutting speed','2.4 m/min'],['Sheet thickness','16 mm']],devices:['CNC cutter','Part unloader','Sheet feeder']},
 {name:'AGV transfer',input:'Pallet and transport order',out:'Parts at the next station',text:'An automated guided vehicle docks with the roller conveyor, accepts a pallet of side plates and delivers it to the next station.',steps:['Match the pallet to its order','Dispatch the vehicle along the aisle','Unload and confirm handover'],metrics:[['Transfer time','132 s'],['On-time delivery','99.6%']],devices:['Guided vehicle','Roller conveyor','Buffer rack']},
 {name:'Welding',input:'Turntable parts and weld program',out:'Welded turntable base',text:'Two robots follow opposite arcs of the joint while a positioner rotates the clamped base. A final scan checks the seam.',steps:['Locate and clamp the turntable','Align the torches and weld the ring','Scan the completed seam'],metrics:[['Welding current','268 A'],['Seam deviation','0.6 mm']],devices:['Welding robot','Positioner','Weld scanner']},
 {name:'Coating',input:'Inspected steel components',out:'Cured components',text:'Two spray arms coat the structural component as it passes through the booth. A roller conveyor moves the coated part into the curing oven.',steps:['Clean and load the component','Apply the coating in parallel passes','Cure the finish and inspect coverage'],metrics:[['Oven temperature','82 °C'],['Heating power','126 kW']],devices:['Spray robot','Curing oven','Exhaust fan']},
 {name:'Assembly',input:'Chassis, pump, turntable and boom',out:'Concrete pump truck',text:'The assembly team mounts the turntable, lowers the folded boom and connects the delivery line. The truck leaves the station after inspection.',steps:['Position the chassis and pump','Fit the turntable, boom and piping','Run the final inspection'],metrics:[['Assembly cycle','48 min'],['Units this shift','8']],devices:['Bridge crane','Assembly conveyor','Inspection station']}
]
export const devices=stages.flatMap(({devices},stage)=>devices.map((name,j)=>{
  const id=stage*3+j
  return {id,stage,name,code:['AI','CT','AG','WD','PT','AS'][stage]+'-0'+(j+1),status:[5,14].includes(id)?1:id===11?2:0,load:[64,68,32,86,91,0,72,48,45,94,79,0,84,88,0,56,72,91][id]}
}))
export const statusText=['Running','Idle','Service']
export const history=[
 [5,'Truck cleared for release','Inspection station',2],[2,'Pallet delivered to welding','Guided vehicle',6],[3,'Scheduled scanner service','Weld scanner',12],
 [0,'Layout sent to cutter','Nesting console',17],[4,'Curing cycle completed','Curing oven',22],[1,'Parts ready for transfer','CNC cutter',25],
 [3,'Turntable weld completed','Welding robot',31],[2,'Pallet returned to buffer','Buffer rack',38],[4,'Spray cycle completed','Spray robot',44],[5,'Boom installed','Bridge crane',49]
]
export const pad=n=>String(n).padStart(2,'0')
export function clock(d){return [d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(':')}
export const ago=(m,now)=>clock(new Date(now-m*60000))
