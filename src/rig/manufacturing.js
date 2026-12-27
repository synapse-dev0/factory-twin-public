// Keep unsent work separate from released production data. A new design
// iteration, supplier or pilot must not inherit an obsolete proposal.
export function processKey(r){
  const p=r.p
  return [p.model,r.part.id,p.pilot||'regular',r.draftBase??p.version,p.iteration||0].join('/')
}
export function saveStudy(s,r,review){
  const key=processKey(r),next={...s.processHolds}
  if(review?.draft&&Object.keys(review.draft).length){
    next[key]={...review,model:r.model,job:r.p.job,treeOpen:false,card:false,inspectorClosed:false,
      title:r.part.label,doc:r.part.id,revision:r.p.version}
  }else delete next[key]
  return next
}
export const requests={
 'SF-SG':['焊接工装避让与试装|Check weld fixture clearance','自动化工程部|Automation','复核压块与焊枪通道，比较调整前后的装夹方案。|Review clamp clearance and compare setups.','fixture','fixture'],
 'EX-S-BK01':['铲斗侧板节材评估|Bucket plate yield','套料编程部|Nesting','比较预孔与下料条件，同板幅排样后再决定是否采纳。|Compare cut requirements on the same sheet before approval.','rough','params'],
 'EX-M-BM07':['增厚后的工艺重规划|Replan after reinforcement','项目管理部|Project Management','复核板厚、焊后加工与首件检验对交付节点的影响。|Check thickness, post-weld finishing and first article timing.','stock','route'],
 'LM-EP':['法兰孔精加工复核|Review flange finishing','机械加工|Machining','核对预孔余量、定位基准和终检方式。|Review pilot stock, datums and final checks.','finish','params'],
 'MM-GP':['加强板下料要求|Blank specification','产品研发部|R&D','确定下料轮廓与预孔公差。|Define profile and pilot tolerance.','profile','params'],
 'UM-LP':['连接板定位方案|Plate location','产品研发部|R&D','复核定位孔与侧向限位。|Review locating holes and stops.','fixture','fixture'],
 'EX-S-BM06':['耳板检验计划|Lug inspection','产品研发部|R&D','确定孔系中检与终检要求。|Set bore checkpoints and final inspection.','check','quality'],
 'EX-M-ST04':['连接板工序编排|Sequence link plate','产品研发部|R&D','确认组焊和孔系加工顺序。|Set welding and bore sequence.','stock','route']
}
export function processRequest(r){
  if(r.source===1)return ['外协验收要求|Subcontract acceptance','产品研发部|R&D','核对材料、尺寸与到货检验。|Check certification and receipt inspection.','receive','quality']
  return requests[r.part.id]||['工艺路线编制|Define routing','产品研发部|R&D','复核图纸、工艺尺寸与检验要求。|Verify dimensions and inspection.','raw','route']
}
export const shopSequence=p=>p?.afterWeld?[0,1,2,3,4,5]:[0,1,3,2,4,5]
export const stepsAt={FIRST:'check',ROUGH:'machine',SEMI:'semi',OUT:'finish',PREP:'profile',WELD:'fixture',MILL:'finish',QC:'check',IPQC:'gate',PAINT:'check',CUT:'rough',FIT:'check',GATE:'receive'}
export const routeTo=(p,id)=>p.source===3?(id==='finish'?'size':id==='rough'?'machine':id):id
export const clipOrder=p=>p.diagonal?[0,3,1,2]:[0,1,2,3]
export const clampShift=(p,i)=>p.jaws?.[i]||0
// A swept clearance envelope for this example, not a collision solver.
export const clearance=(p,i)=>Math.round(32+clampShift(p,i)-(p.paired?12:0))
export function fixtureRisk(p){
  const i=[0,1,2,3].find(i=>clearance(p,i)<15)
  if(i!=null)return '压块 '+(i+1)+' 侵入焊枪预留区，请向外移位。|Clamp '+(i+1)+' enters torch clearance. Move it outward.'
  if(p.afterWeld&&!p.edgeDatum)return '焊前孔尚未精加工，请改用底面与两边定位。|Bores are unfinished at welding. Use edge datums.'
  return null
}
export const deviceNames=['标准加工中心|Standard machining center','高速加工中心|High-speed center','外协精加工|Subcontract finishing']
export const fitNames=['按图装配|Drawing fit','首台配合复核|First unit fit check']
export const coatNames=['常规防护|Standard coating','孔口遮蔽并复检|Mask bores and check']
export const prepNames=['去毛刺|Deburr','坡口与去毛刺|Bevel and deburr']
