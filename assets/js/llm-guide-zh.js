/* 学习路线：从 LLM 训练到航空 world model（中文版）。
   Interactive study map for /zh/blog/learning-route-llm-world-models/, the Chinese twin of
   assets/js/llm-guide.js (same engine, same stage ids, same localStorage key, so progress
   carries across the two languages). The W5/W6 stages and the wair diagram keep the
   aviation framing of the Chinese original. Plain ES5 in one IIFE; the page markup lives in
   _pages/zh/learning-route-llm-world-models.html and the styles in assets/css/llm-guide.css
   (every selector scoped under #guide). */
(function(){
"use strict";
if(!document.getElementById("guide")){return;}
var NS="http://www.w3.org/2000/svg";
var RM=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
function $(s,r){return (r||document).querySelector(s);}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
function S(tag,attrs,parent){var e=document.createElementNS(NS,tag);if(attrs){for(var k in attrs){e.setAttribute(k,attrs[k]);}}if(parent){parent.appendChild(e);}return e;}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function A(t,u){return '<a href="'+u+'" target="_blank" rel="noopener">'+t+'</a>';}
function clock(){var ids=[];return{
  int:function(ms,fn){var id=setInterval(fn,ms);ids.push(["i",id]);return id;},
  out:function(ms,fn){var id=setTimeout(fn,ms);ids.push(["t",id]);return id;},
  clear:function(){ids.forEach(function(p){if(p[0]==="i"){clearInterval(p[1]);}else{clearTimeout(p[1]);}});ids=[];}
};}
var SUPM={"0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","-":"⁻"};
function sup(n){return String(n).split("").map(function(c){return SUPM[c]||c;}).join("");}
function sci(x){var s=x.toExponential(1).split("e");return s[0]+"×10"+sup(parseInt(s[1],10));}
function fmtGB(x){return x<10?x.toFixed(1):Math.round(x).toLocaleString("en-US");}
function fmtN(n){var en=n>=1e12?(n/1e12).toFixed(1)+"T":(n>=1e9?(n/1e9).toFixed(n<1e10?1:0)+"B":(n/1e6).toFixed(0)+"M");var zh=n>=1e12?(n/1e12).toFixed(1)+" 万亿":(n>=1e8?Math.round(n/1e8).toLocaleString("en-US")+" 亿":Math.round(n/1e4).toLocaleString("en-US")+" 万");return zh+"（"+en+"）";}
function setPressed(group,attr,val){$$("button",group).forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute(attr)===String(val)));});}
function segBtns(id,label,items,cur){return '<div class="seg" id="'+id+'" role="group" aria-label="'+label+'">'+items.map(function(it){return '<button type="button" data-v="'+it[0]+'" aria-pressed="'+(String(it[0])===String(cur))+'">'+it[1]+'</button>';}).join("")+'</div>';}
function onSeg(el,fn){el.addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}setPressed(el,"data-v",b.getAttribute("data-v"));fn(b.getAttribute("data-v"));});}
function mkSvg(parent,W,H,label){return S("svg",{viewBox:"0 0 "+W+" "+H,"class":"sv",role:"img","aria-label":label},parent);}
function txt(svg,x,y,s,cls,anchor){var t=S("text",{x:x,y:y,"class":cls||"axt"},svg);if(anchor){t.setAttribute("text-anchor",anchor);}t.textContent=s;return t;}
function ln(svg,x1,y1,x2,y2,cls){return S("line",{x1:x1,y1:y1,x2:x2,y2:y2,"class":cls},svg);}
function pathOf(f,x0,x1,n,X,Y){var d="";for(var i=0;i<=n;i++){var x=x0+(x1-x0)*i/n;d+=(i?"L":"M")+X(x).toFixed(1)+" "+Y(f(x)).toFixed(1);}return d;}
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function drawIn(paths,c,after){
  if(RM){return;}
  paths.forEach(function(p){var len=p.getTotalLength();p.style.transition="none";p.style.strokeDasharray=len;p.style.strokeDashoffset=len;});
  if(paths.length){void paths[0].getBoundingClientRect();}
  paths.forEach(function(p,k){p.style.transition="stroke-dashoffset 1.5s ease "+(k*0.25)+"s";p.style.strokeDashoffset="0";});
  if(after){c.out(1700+paths.length*250,after);}
}

var U={
  conv1:"https://rlhfbook.com/teach/course/conversation-01/",rlhfbook:"https://rlhfbook.com",rlhfcourse:"https://rlhfbook.com/course",
  jiaxin:"https://jxzhangjhu.github.io/blog/2026/how-frontier-labs-train-llms/",ic:"https://www.interconnects.ai",
  tulu3:"https://arxiv.org/abs/2411.15124",olmo3:"https://arxiv.org/abs/2512.13961",olmo2:"https://arxiv.org/abs/2501.00656",r1:"https://arxiv.org/abs/2501.12948",mimo:"https://arxiv.org/abs/2601.02780",
  cs336:"https://cs336.stanford.edu",nanochat:"https://github.com/karpathy/nanochat",karpathy:"https://www.youtube.com/@AndrejKarpathy",
  ultra:"https://huggingface.co/spaces/nanotron/ultrascale-playbook",smol:"https://huggingface.co/spaces/HuggingFaceTB/smol-training-playbook",
  llama3:"https://arxiv.org/abs/2407.21783",qwen3:"https://arxiv.org/abs/2505.09388",marin:"https://opensource.googleblog.com/2025/12/training-marin-32b-what-an-open-lab-can-build-with-tpus-jax-and-a-little-persistence.html",
  fineweb:"https://arxiv.org/abs/2406.17557",fineweb2:"https://arxiv.org/abs/2506.20920",dclm:"https://arxiv.org/abs/2406.11794",datatrove:"https://github.com/huggingface/datatrove",
  raschka:"https://magazine.sebastianraschka.com/p/the-big-llm-architecture-comparison",gallery:"https://sebastianraschka.com/blog/2026/llm-architecture-gallery.html",
  dsv3:"https://arxiv.org/abs/2412.19437",nemo3u:"https://research.nvidia.com/labs/nemotron/files/NVIDIA-Nemotron-3-Ultra-Technical-Report.pdf",kimik2:"https://arxiv.org/abs/2507.20534",
  chinchilla:"https://arxiv.org/abs/2203.15556",kaplan:"https://arxiv.org/abs/2001.08361",mup:"https://arxiv.org/abs/2203.03466",minicpm:"https://arxiv.org/abs/2404.06395",yarn:"https://arxiv.org/abs/2309.00071",
  spurious:"https://arxiv.org/abs/2506.10947",yue:"https://arxiv.org/abs/2504.13837",prorl:"https://arxiv.org/abs/2505.24864",
  oi:"https://github.com/allenai/open-instruct",lighteval:"https://github.com/huggingface/lighteval",lmeval:"https://github.com/EleutherAI/lm-evaluation-harness",evalguide:"https://github.com/huggingface/evaluation-guidebook",
  gao:"https://arxiv.org/abs/2210.10760",weng:"https://lilianweng.github.io/posts/2024-11-28-reward-hacking/",dpo:"https://arxiv.org/abs/2305.18290",
  spinup:"https://spinningup.openai.com",kl:"http://joschu.net/blog/kl-approx.html",dsmath:"https://arxiv.org/abs/2402.03300",dapo:"https://arxiv.org/abs/2503.14476",drgrpo:"https://arxiv.org/abs/2503.20783",gspo:"https://arxiv.org/abs/2507.18071",
  verl:"https://github.com/volcengine/verl",nemorl:"https://docs.nvidia.com/nemo/rl/0.5.0/guides/grpo.html",trllog:"https://huggingface.co/docs/trl/main/en/logging",
  mismatch:"https://neurips.cc/virtual/2025/126728",nondet:"https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/",
  oaijd:"https://openai.com/careers/research-engineer-frontier-evals-and-environments-san-francisco/",verifiers:"https://github.com/PrimeIntellect-ai/verifiers",
  onetoken:"https://arxiv.org/abs/2507.08794",testsuite:"https://github.com/taoyds/test-suite-sql-eval",bird:"https://bird-bench.github.io",
  opd:"https://thinkingmachines.ai/blog/on-policy-distillation/",tinker:"https://github.com/thinking-machines-lab/tinker-cookbook",lora:"https://thinkingmachines.ai/blog/lora/",
  razor:"https://arxiv.org/abs/2509.04259",gkd:"https://arxiv.org/abs/2306.13649",
  scalebook:"https://jax-ml.github.io/scaling-book",brrr:"https://horace.io/brrr_intro.html",gpumode:"https://github.com/gpu-mode/lectures",flash:"https://arxiv.org/abs/2205.14135",
  zero:"https://arxiv.org/abs/1910.02054",titan:"https://github.com/pytorch/torchtitan",megatron:"https://github.com/NVIDIA/Megatron-LM",
  vllm:"https://arxiv.org/abs/2309.06180",sglang:"https://arxiv.org/abs/2312.07104",disagg:"https://arxiv.org/abs/2506.05508",
  asyncrl:"https://huggingface.co/blog/async-rl-training-landscape",slime:"https://github.com/THUDM/slime",r3:"https://arxiv.org/abs/2510.11370",april:"https://arxiv.org/abs/2509.18521",glm45:"https://arxiv.org/abs/2508.06471",
  stas:"https://github.com/stas00/ml-engineering"
};

/* ---------- content ---------- */
var NODES=[
{id:"m1",code:"M1",track:"m",region:"全局",short:"全局",title:"全局：一个模型从数据到上线",depth:"懂原理",
 goal:"能画出完整的训练流水线：数据 → tokenizer → 预训练 → mid-training → SFT → 偏好和 RL → 蒸馏 → 评测 → 部署；说出每一段的输入、输出、规模量级和主要风险，以及它依赖哪块 infra。",
 boss:"只见树木：懂其中一段，不懂上下游怎么互相制约",loot:"一张全流程图，每段写清输入、输出、规模和风险",adv:"",d:"lifecycle",
 cap:"自动轮播每个阶段，也可以点任意阶段查看；“进入这一关”直接跳到对应关卡。",
 find:["先看 "+A("Karpathy",U.karpathy)+" 的 “Deep Dive into LLMs like ChatGPT” 建立全景，再用 "+A("nanochat",U.nanochat)+" 一个仓库跑通 tokenizer → 预训练 → SFT → RL → 评测。",
  A("Stanford CS336",U.cs336)+" 2026 的课表本身就是一张全流程地图：tokenization → 架构 → GPU 和 kernel → 并行 → scaling laws → 推理 → 评测 → 数据 → SFT/RLHF → RLVR。",
  "Hugging Face 的 "+A("Smol Training Playbook",U.smol)+"：一个真实模型（SmolLM3）从立项、消融、架构、数据、训练马拉松、后训练到 infra 的完整记录。",
  "开放模型的记录比闭源报告更有用，因为失败也写了出来："+A("OLMo 2",U.olmo2)+"、"+A("Marin 32B",U.marin)+"。"],
 ex:["读 "+A("Llama 3 tech report",U.llama3)+"，把每一章对到本页的流水线上，标出前面阶段的哪些决策要在后面阶段“还债”。",
  "跟着 Marin 32B 的公开记录看一次真实训练：loss spike 怎么出现，梯度裁剪、跳步、重建优化器状态、换 Muon 都试过没用，最后换成带 QK-Norm 的架构才解决。"],
 quiz:["预训练数据里的哪些决策，会限制后训练能达到的上限？","推理成本为什么会改变预训练时“参数量和 token 数”的取舍？","一次 RL 训练变慢，可能卡在流水线的哪几处？"],
 src:[["Stanford CS336（2026）",U.cs336],["karpathy/nanochat",U.nanochat],["Andrej Karpathy 的 YouTube 频道",U.karpathy],["Smol Training Playbook",U.smol],["The Llama 3 Herd of Models",U.llama3],["Training Marin 32B",U.marin],["OLMo 2",U.olmo2]]},

{id:"m2",code:"M2",track:"m",region:"预训练",short:"预训练数据",title:"预训练数据",depth:"懂原理，做过一次小规模",
 goal:"懂一条网页数据流水线的每一步：正文抽取 → 语言识别 → 规则过滤 → 去重 → 质量分类器 → 配比；知道为什么数据常被认为是最大的杠杆，以及怎样用小模型消融来做数据决策。",
 boss:"凭直觉挑数据：没做消融就定配比",loot:"跑通一次 Common Crawl → 训练数据的小流水线",adv:"",d:"funnel",
 cap:"<span class=\"tag-illu\">示意</span>每一步剩下的比例只是示意，不对应任何真实数据集。点任意一步看它做什么、有什么坑。",
 find:[A("FineWeb",U.fineweb)+"：96 个 Common Crawl 快照、15T token；用“早期信号”基准做小模型消融；跨快照的全局 MinHash 去重反而变差。",
  A("DCLM",U.dclm)+"：240T token 的候选池加 fastText 质量分类器；分类器的细节能让 7B 模型的 MMLU 在 35% 到 44% 之间变化。",
  A("Smol Playbook",U.smol)+" 的数据章节：配比的反直觉之处、多阶段课程、怎样为数据配比设计消融。",
  "CS336 2026 的 Assignment 4：把原始 Common Crawl 转成预训练数据（过滤加去重）。工具上直接用 "+A("datatrove",U.datatrove)+"。"],
 ex:["做 CS336 A4，或用 datatrove 在一个 Common Crawl 快照的子集上跑完：抽取、语言识别、规则过滤、MinHash 去重、质量分类。",
  "用两种过滤策略各训一个 10 亿参数以下的小模型，用早期信号基准比较。"],
 quiz:["为什么全局去重有时反而让效果变差？","挑“早期信号”基准要满足哪些条件？","质量分类器偏好“像教科书”的文本，可能带来什么副作用？"],
 src:[["The FineWeb Datasets",U.fineweb],["FineWeb2",U.fineweb2],["DataComp-LM（DCLM）",U.dclm],["huggingface/datatrove",U.datatrove],["Smol Training Playbook",U.smol],["Stanford CS336",U.cs336]]},

{id:"m3",code:"M3",track:"m",region:"预训练",short:"Tokenizer 与架构",title:"Tokenizer 与模型架构",depth:"能手写",
 goal:"懂 BPE；能说清现代 decoder 和 GPT-2 的差别（RMSNorm、SwiGLU、RoPE、GQA/MLA、QK-Norm）；懂 MoE 的路由和负载均衡；知道混合注意力（滑窗、线性注意力、Mamba 和全注意力混用）为什么出现。",
 boss:"背得出名词，说不出取舍",loot:"一张“GPT-2 → 2026 开源模型”的结构差异表",adv:"",d:[["结构对比","arch"],["MoE 路由","moe"]],
 cap:"「结构对比」逐行轮播 GPT-2 到现代开源模型的变化；「MoE 路由」对比有无负载均衡时专家的负载。",
 find:["Raschka 的 "+A("The Big LLM Architecture Comparison",U.raschka)+"（2026 年 4 月仍在更新）和 "+A("LLM Architecture Gallery",U.gallery)+"：几十个开源模型的结构并排对比。",
  "CS336 第 3、4 讲：架构与超参、注意力的替代方案和 MoE。",
  "一手材料读架构章节："+A("DeepSeek-V3",U.dsv3)+"（MLA、MoE、无辅助 loss 的负载均衡）、"+A("Kimi K2",U.kimik2)+"（MuonClip）、"+A("Nemotron 3 Ultra",U.nemo3u)+"（Mamba 和注意力混合的 MoE）。",
  "Tokenizer 看 Karpathy 的 tokenizer 视频和 nanochat 的 tokenizer 代码。"],
 ex:["在 CS336 A1 的模型上逐个替换组件（LayerNorm → RMSNorm、GELU → SwiGLU、绝对位置 → RoPE），小规模训练比较 loss。",
  "手写一个 top-k MoE 层，先不加负载均衡，观察专家塌缩；再加上负载均衡 loss 对比。",
  "训一个 BPE tokenizer，比较不同词表大小对中文和代码的压缩率。"],
 quiz:["GQA 和 MLA 各自省的是什么？代价是什么？","MoE 的总参数量和激活参数量分别决定什么？","Kimi K2 为什么用 QK-Clip 而不用 QK-Norm？（提示：MLA 在推理时不会显式构造完整的 K）"],
 src:[["The Big LLM Architecture Comparison",U.raschka],["LLM Architecture Gallery",U.gallery],["DeepSeek-V3",U.dsv3],["Kimi K2",U.kimik2],["Nemotron 3 Ultra",U.nemo3u],["Stanford CS336",U.cs336]]},

{id:"m4",code:"M4",track:"m",region:"预训练",short:"预训练与 scaling",title:"预训练与 scaling",depth:"懂原理，做过小规模",
 goal:"会用 scaling law 做预算决策（C ≈ 6ND，Chinchilla 约每个参数 20 个 token，以及现代小模型为什么远超这个比例）；懂超参迁移（μP）、优化器（AdamW、Muon）、学习率调度（cosine 和 WSD）、训练稳定性（loss spike、QK-Norm），会看训练监控。",
 boss:"Loss spike 和悄无声息的吞吐下降",loot:"一条自己拟合的 scaling law",adv:"",d:[["算力怎么分","chin"],["学习率调度","lr"]],
 cap:"「算力怎么分」按 Chinchilla 估算最优参数量，并标出几个真实模型的位置；「学习率调度」<span class=\"tag-illu\">示意</span>对比 cosine 和 WSD。",
 find:[A("Chinchilla",U.chinchilla)+" 和 "+A("Kaplan et al.",U.kaplan)+"；CS336 2026 的 Assignment 3 让你通过训练 API 自己拟合 scaling law。",
  A("Smol Playbook",U.smol)+"：“每个大模型都从小消融开始”，优化器和超参，以及“训练马拉松”里三个吞吐之谜和 loss 噪声的排查。",
  "稳定性的一手记录："+A("Kimi K2",U.kimik2)+" 用 MuonClip 训完 15.5T token 没有一次 loss spike；"+A("Marin 32B",U.marin)+" 的 spike 试遍常规手段都无效，最后靠加 QK-Norm 解决。",
  A("MiniCPM",U.minicpm)+" 的 WSD 调度：不用预先定总步数，衰减阶段可以换成高质量数据；超参迁移看 "+A("μP",U.mup)+"。"],
 ex:["做 CS336 A3，或在 3 到 4 个模型规模上各训一组，拟合 loss 和算力的关系，再预测下一个规模的 loss。",
  "同一个小模型分别用 cosine 和 WSD 训练，比较衰减阶段的 loss 变化；再从 WSD 的稳定段中途拉一条衰减分支。"],
 quiz:["给定算力预算，Chinchilla 最优的参数量和 token 数怎么算？Llama 3 8B 训了 15T token，为什么要“过度训练”？","loss spike 出现后，你按什么顺序处理？","训练吞吐悄悄掉了 20%，可能是哪些原因？"],
 src:[["Chinchilla",U.chinchilla],["Scaling Laws for Neural Language Models（Kaplan）",U.kaplan],["μP（Tensor Programs V）",U.mup],["MiniCPM（WSD）",U.minicpm],["Kimi K2",U.kimik2],["Training Marin 32B",U.marin],["Smol Training Playbook",U.smol],["Stanford CS336",U.cs336]]},

{id:"m5",code:"M5",track:"m",region:"中期训练",short:"Mid-training",title:"Mid-training 与长上下文",depth:"懂原理",
 goal:"懂预训练后期的“退火”：学习率衰减时提高高质量数据（数学、代码、推理、指令风格）的比例；懂长上下文扩展（RoPE 频率调整、YaRN、逐级延长）；知道 mid-training 和后训练的边界越来越模糊，而它决定了后面 RL 的上限。",
 boss:"退火数据污染了评测集",loot:"一次退火消融：同一 checkpoint 用两种退火配比",adv:"",d:"midtrain",
 cap:"<span class=\"tag-illu\">示意</span>各阶段的配比和边界只是示意，形状参考 SmolLM3 这类多阶段课程。光标扫过时显示当前配比。",
 find:[A("Smol Playbook",U.smol)+" 的 mid-training 一节：第 2、3 阶段的配比，以及长上下文从 4k 扩到 128k。",
  A("OLMo 2",U.olmo2)+" 和 "+A("Olmo 3",U.olmo3)+" 的 mid-training 章节：数据、配比和中间 checkpoint 全部公开。",
  A("YaRN",U.yarn)+"：RoPE 长上下文扩展的常用方法。",
  "Marin 32B 的教训：退火时混入的缓存数学数据造成了评测污染；shuffle 的实现还让训练 loss 出现了相位偏移。"],
 ex:["拿一个 OLMo 的公开中间 checkpoint，用两种退火配比各训一小段，比较数学和通用能力的变化。",
  "用 YaRN 把一个小模型的上下文从 4k 扩到 16k，用“大海捞针”测试检索能力。"],
 quiz:["为什么在学习率衰减阶段加入高质量数据效果最好？","Spurious Rewards 发现，Qwen2.5-Math 用随机 reward 做 RL 也能涨分。这和它的 mid-training 有什么关系？","长上下文扩展之后，短文本能力为什么可能下降？"],
 src:[["Smol Training Playbook",U.smol],["OLMo 2",U.olmo2],["Olmo 3",U.olmo3],["YaRN",U.yarn],["Training Marin 32B",U.marin],["Spurious Rewards",U.spurious]]},

{id:"m6",code:"M6",track:"m",region:"后训练",short:"SFT 与偏好",title:"SFT 与偏好优化",depth:"能动手",
 goal:"能独立跑出可信的 SFT：chat template 正确、只对 assistant 的 token 算 loss、packing、数据配比、去污染，先定好评测再训练；懂 Bradley-Terry 形式的 reward model、会推导 DPO，理解过度优化：代理 reward 越优化，真实效果反而下降。",
 boss:"静默的 chat template 和 EOS bug；reward 过度优化",loot:"一次可信的 SFT，加一张“代理 reward vs 真实指标”曲线",adv:"",d:[["Loss mask","chat"],["过度优化","overopt"]],
 cap:"「Loss mask」轮播三种设置；「过度优化」<span class=\"tag-illu\">示意</span>曲线形状参考 Gao et al. 2022 对 best-of-n 的拟合，长度数字只作示意。",
 find:[A("Tülu 3",U.tulu3)+" 的数据消融，以及 "+A("open-instruct",U.oi)+" 的源码和 config：真实超参在 config 里，不在博客里。",
  A("Smol Playbook",U.smol)+" 的后训练部分：为什么几乎每条 pipeline 都从 SFT 开始、chat template、先做评测。",
  A("rlhfbook",U.rlhfbook)+" 第 5、8、14 章，对应"+A("课程",U.rlhfcourse)+" Lecture 2、6、9；"+A("DPO 原论文",U.dpo)+"自己推一遍。",
  A("Gao et al. 2022",U.gao)+"（reward model 过度优化的定量描述）和 "+A("Lilian Weng 的 reward hacking 长文",U.weng)+"。",
  "DPO、IPO、KTO、ORPO、SimPO、online DPO 的并排对比，见<a href=\"#a2\">图鉴 A2</a>。"],
 ex:["在 Qwen3-1.7B 或 SmolLM3-3B 上用 Tülu 3 SFT mix 的子集训练，训练前先固定评测集；再故意制造一个 chat template 或 EOS bug，看它怎样不报错却悄悄毁掉评测。",
  "训一个 BT reward model，对同一个模型分别做 DPO 和 best-of-n，画出代理 reward 和真实指标的曲线。"],
 quiz:["SFT 做过头，为什么会伤害后面的 RL？","DPO 为什么容易让回答变长？","什么时候用拒绝采样自己产数据（STaR、ReST-EM）？"],
 src:[["Tülu 3",U.tulu3],["allenai/open-instruct",U.oi],["Smol Training Playbook",U.smol],["RLHF and Post-Training Book",U.rlhfbook],["Direct Preference Optimization",U.dpo],["Scaling Laws for Reward Model Overoptimization",U.gao],["Reward Hacking in RL（Lilian Weng）",U.weng]]},

{id:"m7",code:"M7",track:"m",region:"后训练",short:"RL 算法",title:"LLM 上的 RL 算法",depth:"主攻",
 goal:"从 policy gradient 推到 PPO 再到 GRPO，能逐行解释 GRPO 的 loss（组内基线、优势归一化、重要性比率、clip、KL 估计、按 token 还是按序列平均），知道 DAPO、Dr. GRPO、GSPO 各修了什么，也知道 RL 能学到什么、学不到什么。",
 boss:"Entropy 塌缩，以及全组同分没有梯度",loot:"约 300 行手写的 GRPO",adv:"★ 航空 world model 的 RL 后训练直接用这关",d:[["GRPO 优势与 clip","grpo"],["RL 的上限","passk"]],
 cap:"「GRPO 优势与 clip」拖动答对个数看优势怎么分配，切换 clip 上界看梯度何时为 0；「RL 的上限」<span class=\"tag-illu\">示意</span>形状参考 Yue et al. 2025，下面两行是 Spurious Rewards 的定性结论。",
 find:["基础："+A("OpenAI Spinning Up",U.spinup)+"；"+A("Schulman 的 KL 近似短文",U.kl)+"（k1、k2、k3 三种估计）。",
  "原文："+A("DeepSeekMath",U.dsmath)+"（GRPO 出处）、"+A("DAPO",U.dapo)+"、"+A("Dr. GRPO",U.drgrpo)+"、"+A("GSPO",U.gspo)+"。读完公式，再去 TRL 或 verl 找对应的那几行代码。",
  "RL 能学到什么："+A("Yue et al. 2025",U.yue)+"（大 k 时 base 的 pass@k 反超）、"+A("ProRL",U.prorl)+"（足够长的 RL 能扩展边界）、"+A("Spurious Rewards",U.spurious)+"（只在 Qwen 上成立的结论）。",
  "作业：CS336 2026 的 Assignment 5，用 SFT 和 RL 训练模型解数学题。",
  "PPO 之后每个变体改了 loss 的哪一项，见<a href=\"#a3\">图鉴 A3</a> 的 loss 解剖图。"],
 ex:["不用框架，自己写约 300 行的 GRPO，在 GSM8K 或 MATH 上跑。","加上 clip-higher（DAPO），对比两次的 entropy 曲线。","把 loss 的平均方式在按 token 和按序列之间切换，看回答长度怎么变；同一个实验换一个模型家族再跑一次。"],
 quiz:["GRPO 去掉 value model，省了什么、丢了什么？","为什么长 CoT 的 RL 常把 KL 项去掉，而 RLHF 对齐时要保留？","通过率接近 0 或 1 的 prompt 为什么没有梯度？","一篇 RL 论文只在 Qwen2.5-Math-7B 上做实验，你会怎么读？"],
 src:[["OpenAI Spinning Up",U.spinup],["Approximating KL Divergence",U.kl],["DeepSeekMath（GRPO）",U.dsmath],["DAPO",U.dapo],["Dr. GRPO",U.drgrpo],["GSPO",U.gspo],["Yue et al. 2025",U.yue],["ProRL",U.prorl],["Spurious Rewards",U.spurious]]},

{id:"m8",code:"M8",track:"m",region:"后训练",short:"Reward 与环境",title:"Reward、verifier 与环境",depth:"主攻",
 goal:"会设计可验证的 reward（答案检查、单元测试、执行比对）和防 hack 的 rubric 或评委 reward；安全用门控而不是加权平均；会做难度过滤；会搭多轮工具调用的环境。",
 boss:"Reward hacking",loot:"一个公开的 text-to-SQL verifier 环境和 hack 案例目录",adv:"★ 航空项目的 reward 设计从这里来",d:[["verifier 循环","verify"],["门控 vs 加权","gate"]],
 cap:"「verifier 循环」轮播四个判分案例，后两个是 reward hacking；「门控 vs 加权」拖动质量、切换是否违规，看两种 reward 组合方式的差别。",
 find:["前沿团队已经把搭环境和 verifier 当成核心工作，见 "+A("OpenAI Frontier Evals & Environments",U.oaijd)+" 这类岗位描述。",
  A("PrimeIntellect-ai/verifiers",U.verifiers)+" 和 Environments Hub：看别人怎么写环境。",
  A("One Token to Fool LLM-as-a-Judge",U.onetoken)+"：评委 reward 有多脆弱。",
  "Spider 的 "+A("test-suite 评测",U.testsuite)+"：执行比对怎样防止“碰巧一致”。"],
 ex:["用 "+A("BIRD",U.bird)+" 或 Spider 做 text-to-SQL 环境，用执行结果比对当 verifier，跑 RLVR，把遇到的 reward hacking 整理成目录。",
  "难度过滤：去掉通过率接近 0 或 1 的题，比较训练效率。"],
 quiz:["规则 verifier 和 LLM 评委，各在什么时候用？","为什么安全要用门控，而不是和质量分加权平均？","一个 reward 函数上线前，你会怎么测它能不能被 hack？"],
 src:[["OpenAI：Frontier Evals & Environments",U.oaijd],["PrimeIntellect-ai/verifiers",U.verifiers],["One Token to Fool LLM-as-a-Judge",U.onetoken],["Spider test-suite SQL eval",U.testsuite],["BIRD benchmark",U.bird]]},

{id:"m9",code:"M9",track:"m",region:"后训练",short:"蒸馏与 recipe",title:"蒸馏与 recipe 的演化",depth:"能动手",
 goal:"能讲清 post-training recipe 从 2022 到 2026 怎么演化；分清离线、在线和自蒸馏；理解在线蒸馏逐 token 的 reverse-KL、多教师 MOPD 和遗忘的规律。",
 boss:"灾难性遗忘",loot:"一张 recipe 对比表，加一次在线蒸馏复现",adv:"",d:[["recipe 演化","recipes"],["蒸馏方式","distill"]],
 cap:"「recipe 演化」点年份切换或自动播放；「蒸馏方式」轮播三种蒸馏，下方的遗忘对比是定性示意。",
 find:["Lambert 和 Finbarr Timbers 的 "+A("rlhfbook Conversation 1",U.conv1)+"（2026 年 6 月）当索引，附了每篇原始论文的链接；二手综述（如 "+A("Jiaxin Zhang 的 2026 长文",U.jiaxin)+"）只当目录。",
  "Thinking Machines 的 "+A("On-Policy Distillation",U.opd)+"，配合可以直接复现的 "+A("Tinker cookbook",U.tinker)+"；"+A("LoRA Without Regret",U.lora)+"。",
  A("MiMo-V2-Flash",U.mimo)+"（MOPD 的出处）；"+A("RL's Razor",U.razor)+"（遗忘和偏离 base 的 KL 相关）；"+A("GKD",U.gkd)+"。",
  "离线蒸馏、OPD、多教师 OPD、自蒸馏和拒绝采样一族的并排对比，见<a href=\"#a4\">图鉴 A4</a>。"],
 ex:["做一张对比表：每个模型一行，列是 SFT 数据、偏好或 RL 算法、reward 来源、是否保留 KL、是否蒸馏、分几个阶段。精读 "+A("Tülu 3",U.tulu3)+" → "+A("Olmo 3",U.olmo3)+"。",
  "用 Tinker cookbook 复现在线蒸馏（文档给出的结果是 LoRA rank 128、AIME'24 约 76.7%），再对比 SFT 和在线蒸馏各遗忘了多少。"],
 quiz:["为什么 Llama 3 不用在线 RL，DeepSeek-R1 却以 RL 为核心？","为什么 2026 年转向“多个专科教师加在线蒸馏”？","什么时候用蒸馏继承能力，什么时候必须靠 RL 自己学？"],
 src:[["rlhfbook Conversation 1",U.conv1],["How frontier labs train LLMs（2026）",U.jiaxin],["On-Policy Distillation",U.opd],["tinker-cookbook",U.tinker],["LoRA Without Regret",U.lora],["MiMo-V2-Flash",U.mimo],["RL's Razor",U.razor],["DeepSeek-R1",U.r1]]},

{id:"m10",code:"M10",track:"m",region:"评测",short:"评测体系",title:"评测体系",depth:"主攻",
 goal:"为每个阶段选对评测：预训练看 loss 和“早期信号”基准，后训练看能力评测（指令遵循、数学、代码、agent），上线后看真实使用；会做污染检查和显著性判断，知道 LLM 评委的偏差。",
 boss:"在噪声上做决策",loot:"一套分阶段的评测方案，每个结论都带置信区间",adv:"★ 判断一个提升算不算数",d:[["早期信号","evalsig"],["这个提升算不算数","ci"]],
 cap:"「早期信号」<span class=\"tag-illu\">示意</span>不同基准在小规模训练中的形状；「这个提升算不算数」按二项分布近似估算评测噪声。",
 find:["Hugging Face 的 "+A("LLM Evaluation Guidebook",U.evalguide)+"（来自 Open LLM Leaderboard 和 lighteval 的经验）和 "+A("lighteval",U.lighteval)+"、"+A("lm-evaluation-harness",U.lmeval)+"。",
  A("FineWeb",U.fineweb)+" 怎么挑早期信号基准：小规模也能单调上升、噪声小、高于随机水平。",
  "CS336 2026 第 12 讲（评测）；Smol Playbook 的 “evals before everything”。",
  A("One Token to Fool LLM-as-a-Judge",U.onetoken)+"：评委也要被评测。"],
 ex:["在 M4 的小模型训练中每隔一段评测 6 个基准，挑出哪些在小规模就有信号、哪些一直停在随机水平。","对一个后训练改动用 bootstrap 或配对检验给出置信区间，再决定是否采信。"],
 quiz:["为什么小模型上 MMLU 常常停在随机水平附近？用什么替代？","AIME 只有 30 题，提升 3 分算不算数？","怎么检查一个基准是否已经被训练数据污染？"],
 src:[["LLM Evaluation Guidebook",U.evalguide],["huggingface/lighteval",U.lighteval],["lm-evaluation-harness",U.lmeval],["The FineWeb Datasets",U.fineweb],["One Token to Fool LLM-as-a-Judge",U.onetoken],["Stanford CS336",U.cs336]]},

{id:"i1",code:"I1",track:"i",region:"Infra",short:"GPU 与性能",title:"GPU 与性能",depth:"能动手",
 goal:"懂 GPU 的内部结构（SM、Tensor Core、HBM 和 SRAM 层级）、roofline 模型、算术强度和 MFU；知道 FlashAttention 为什么快（减少 HBM 读写，而不是减少计算量）；会用 profiler 找瓶颈，写过一个 Triton kernel。",
 boss:"以为慢是因为算力不够，其实卡在内存带宽",loot:"一份训练 step 的 profile 和 MFU 计算",adv:"",d:"roofline",
 cap:"拖动 batch 大小，看一次 8192×8192 的 bf16 矩阵乘落在 roofline 的哪一侧。按 H100 SXM：bf16 稠密峰值 989 TFLOPS，HBM 带宽 3.35 TB/s。",
 find:["Google DeepMind 的 "+A("How to Scale Your Model",U.scalebook)+"：roofline、Transformer 的计算量和显存、profiling（以 TPU 为例，原理通用）。",
  "Horace He 的 "+A("Making Deep Learning Go Brrrr From First Principles",U.brrr)+"：计算、内存带宽、额外开销三类瓶颈。",
  A("GPU MODE 讲座",U.gpumode)+"（Triton 实战、FlashAttention 3、CUDA 性能清单）和 PMPP 教材；"+A("FlashAttention",U.flash)+" 原论文。",
  "CS336 2026 第 5、6 讲（GPU、kernel 和 Triton）和 Assignment 2；Smol Playbook 的 infra 章节（GPU 内部、内存层级、roofline）。"],
 ex:["做 CS336 A2：profile 自己的模型，用 Triton 写 FlashAttention2。","对一个训练 step 用 PyTorch profiler 找出最慢的三个算子，算出 MFU。"],
 quiz:["decode 阶段为什么受内存带宽限制？batch 要多大才会转为受算力限制？","FlashAttention 没有减少 FLOPs，为什么更快？","MFU 只有 25%，你会先查什么？"],
 src:[["How to Scale Your Model",U.scalebook],["Making Deep Learning Go Brrrr",U.brrr],["GPU MODE lectures",U.gpumode],["FlashAttention",U.flash],["Stanford CS336",U.cs336],["Smol Training Playbook",U.smol]]},

{id:"i2",code:"I2",track:"i",region:"Infra",short:"分布式训练",title:"分布式训练与显存",depth:"能动手",
 goal:"会算训练显存（混合精度 Adam 每个参数 16 字节，外加激活值）；懂 DP、ZeRO-1/2/3（FSDP）、TP、PP、CP、EP 各切什么、通信代价在哪；会按“先放得下 → 达到目标 batch → 优化吞吐”三步选并行配置。",
 boss:"凭感觉选并行配置",loot:"同一个模型几种并行配置的吞吐和显存对比",adv:"",d:"zero",
 cap:"拖动模型大小、切换卡数和切分方式，看每张卡要存多少（只画前 8 张卡；不含激活值）。公式来自 ZeRO 论文：权重 2 字节 + 梯度 2 字节 + 优化器 12 字节。",
 find:["Hugging Face 的 "+A("Ultra-Scale Playbook",U.ultra)+"：基于最多 512 张卡、4000 多次扩展实验，讲清每种并行。",
  A("How to Scale Your Model",U.scalebook)+" 的训练并行章节；"+A("ZeRO",U.zero)+" 原论文。",
  "代码："+A("torchtitan",U.titan)+"（PyTorch 原生的 FSDP2、TP、PP）和 "+A("Megatron-LM",U.megatron)+"（TP、PP、EP）。",
  A("Smol Playbook",U.smol)+" 的“三步找并行配置”；CS336 2026 第 7、8 讲和 A2 的分布式部分。"],
 ex:["在 8 张卡上，对同一个 1B 到 3B 的模型分别跑 DDP、FSDP、FSDP+TP，记录显存、吞吐和通信时间的占比。","用 torchtitan 的配置复现一个 8B 模型的训练吞吐基线。"],
 quiz:["ZeRO-3 和 TP 都能切参数，区别在哪？各适合什么时候？","MoE 为什么需要 expert 并行？all-to-all 通信的代价在哪？","为什么 TP 通常只在单机 8 卡内用？"],
 src:[["The Ultra-Scale Playbook",U.ultra],["How to Scale Your Model",U.scalebook],["ZeRO",U.zero],["pytorch/torchtitan",U.titan],["NVIDIA/Megatron-LM",U.megatron],["Smol Training Playbook",U.smol]]},

{id:"i3",code:"I3",track:"i",region:"Infra",short:"推理与服务",title:"推理与服务",depth:"能动手",
 goal:"懂 prefill 和 decode 的区别（前者受算力限制，后者受带宽限制）、KV cache 的大小、PagedAttention、continuous batching、prefix cache、投机解码、量化、prefill/decode 分离；知道首 token 延迟和每 token 延迟各由什么决定。这也是 RL rollout 速度的上限。",
 boss:"KV cache 撑爆显存",loot:"一份 vLLM 或 SGLang 的吞吐 benchmark",adv:"",d:[["KV cache 计算","kv"],["continuous batching","batching"]],
 cap:"「KV cache 计算」切换模型、上下文和并发；「continuous batching」对比静态批处理和 continuous batching 在同样时间里完成的请求数。",
 find:[A("vLLM 论文",U.vllm)+"（PagedAttention）和 "+A("SGLang 论文",U.sglang)+"（RadixAttention，复用公共前缀）；两者源码里的 scheduler。",
  A("How to Scale Your Model",U.scalebook)+" 的推理章节（以 serving LLaMA 3-70B 为例）；CS336 2026 第 10 讲。",
  "prefill/decode 分离读 "+A("Beyond the Buzz",U.disagg)+" 这类务实分析：分离不是万能的。"],
 ex:["用 vLLM 跑一个 8B 模型，画出吞吐随并发和输出长度的变化；在 GRPO 式负载（同一个 prompt 采样 8 次）上开关 prefix cache 对比。","算出你的 rollout 配置下 KV cache 能放下多少条并发序列，再和实测对比。"],
 quiz:["Llama 3 8B 每个 token 的 KV cache 多大？8k 上下文、64 条并发要多少显存？","为什么 continuous batching 能大幅提高吞吐？","投机解码在什么情况下反而变慢？"],
 src:[["vLLM（PagedAttention）",U.vllm],["SGLang（RadixAttention）",U.sglang],["How to Scale Your Model",U.scalebook],["Beyond the Buzz: inference disaggregation",U.disagg],["Stanford CS336",U.cs336]]},

{id:"i4",code:"I4",track:"i",region:"Infra",short:"RL 系统",title:"RL 系统与稳定性",depth:"能动手",
 goal:"懂 rollout 引擎和训练引擎分离的架构、同卡和分离部署、同步和异步（以及 staleness 控制）、长尾和 partial rollout、权重同步、训推不一致和 TIS、MoE 的路由重放。",
 boss:"训推不一致导致的训练崩溃",loot:"一套 RL 监控面板，加 TIS 开关和同步/异步的对比",adv:"",d:[["训推不一致","system"],["同步 vs 异步","async"]],
 cap:"「训推不一致」<span class=\"tag-illu\">模拟数据</span>只示意崩溃的形态和最早的信号；「同步 vs 异步」<span class=\"tag-illu\">示意</span>两种调度下 GPU 的空转。",
 find:["Hugging Face 的 "+A("Keep the Tokens Flowing",U.asyncrl)+"（2026 年 3 月）：16 个开源 RL 库按编排、buffer、权重同步、staleness、partial rollout 等七个维度对比，结论是推理和训练拆到两组 GPU、中间用 buffer 连接、两边同时跑。",
  "框架源码："+A("verl",U.verl)+"、"+A("slime",U.slime)+"（Megatron 加 SGLang，GLM 系列在用）、"+A("NeMo RL",U.nemorl)+"；指标定义看 "+A("TRL logging",U.trllog)+"。",
  "稳定性："+A("On the Rollout-Training Mismatch",U.mismatch)+"（TIS）、"+A("R3 路由重放",U.r3)+"（MoE RL 的路由不一致）、"+A("Defeating Nondeterminism",U.nondet)+"；长尾看 "+A("APRIL",U.april)+"。"],
 ex:["用 verl 在单节点跑 GRPO，固定一套面板：reward 和评测准确率、entropy、clip 比例（按优势正负分开）、截断率和长度、两边 logprob 的差。分别开、关 TIS 对比。","同一个任务分别跑同步和一步异步，比较吞吐和稳定性。"],
 quiz:["reward 在涨但评测在掉，你按什么顺序排查？","异步带来的 staleness 怎么控制？","MoE 做 RL 为什么需要路由重放？"],
 src:[["Keep the Tokens Flowing（Hugging Face）",U.asyncrl],["volcengine/verl",U.verl],["THUDM/slime",U.slime],["On the Rollout-Training Mismatch",U.mismatch],["Rollout Routing Replay（R3）",U.r3],["APRIL",U.april],["Defeating Nondeterminism in LLM Inference",U.nondet]]},

{id:"i5",code:"I5",track:"i",region:"Infra",short:"环境与沙箱",title:"环境与沙箱",depth:"能动手",
 goal:"懂 agentic RL 的环境 infra：每条轨迹一个隔离沙箱、高并发调度、工具调用超时和重试、verifier 延迟、状态重置与可复现；知道环境吞吐会直接卡住 GPU。",
 boss:"GPU 在等沙箱",loot:"给 text-to-SQL 环境加上沙箱，并做并发压测",adv:"",d:"sandbox",
 cap:"<span class=\"tag-illu\">简化模型</span>假设每步生成 1 秒，GPU 能同时处理交错的多条轨迹而不变慢。",
 find:[A("GLM-4.5",U.glm45)+" tech report：为每个任务提供隔离环境的高并发 Docker 运行时，以及 slime 训练框架。",
  A("PrimeIntellect-ai/verifiers",U.verifiers)+" 和 Environments Hub：环境怎么打包、复用。",
  A("slime",U.slime)+" 的 agent 模块和 fully async 示例：长尾 agent 轨迹怎么调度。"],
 ex:["把 M8 的 text-to-SQL 环境容器化，压测 32、128、512 并发下的执行延迟和失败率。","给工具调用加超时和重试，观察对 reward 分布的影响；故意不重置沙箱状态，看会出现什么 reward 问题。"],
 quiz:["一条轨迹有 10 次工具调用，每次 2 秒，GPU 利用率会怎样？怎么缓解？","沙箱状态没重置干净，会造成什么样的 reward 问题？"],
 src:[["GLM-4.5",U.glm45],["PrimeIntellect-ai/verifiers",U.verifiers],["THUDM/slime",U.slime],["Keep the Tokens Flowing",U.asyncrl]]},

{id:"i6",code:"I6",track:"i",region:"Infra",short:"集群与实验",title:"集群可靠性与实验管理",depth:"懂原理，演练过",
 goal:"懂大规模训练的日常：硬件故障是常态（Llama 3 在 16,384 张 H100 上训 54 天，被打断 466 次，约每 3 小时一次，有效训练时间仍在 90% 以上）；checkpoint 的频率和异步保存；节点健康检查；调度；数据加载；实验追踪和可复现。",
 boss:"一次故障丢掉几小时的训练",loot:"一次“杀进程 → 从 checkpoint 恢复 → 曲线接上”的演练",adv:"",d:"goodput",
 cap:"<span class=\"tag-illu\">简化模型</span>故障率按 Llama 3 的数字随卡数线性缩放，重启按 10 分钟估计；随机故障可以重新抽一组。",
 find:[A("Llama 3 tech report",U.llama3)+" 的可靠性章节：故障分类、有效训练时间。",
  "Stas Bekman 的 "+A("Machine Learning Engineering Open Book",U.stas)+"：存储、网络、Slurm、容错、checkpoint，以及配套的调试手册。",
  A("Smol Playbook",U.smol)+" 的 infra 章节：节点健康监控、checkpoint 管理、自动评测。",
  A("Marin",U.marin)+" 的做法：每一步的超参、代码版本、数据和指标都记录，失败的实验也记录。"],
 ex:["在多卡训练中途杀进程，从 checkpoint 恢复，检查 loss 曲线、数据顺序和随机数状态是否接上（Marin 曾因 shuffle 实现导致 loss 出现相位偏移）。","给自己的实验立规矩：每次运行记录代码提交、配置、数据版本和随机种子。"],
 quiz:["1 万张卡的集群，checkpoint 间隔该怎么定？","恢复训练后 loss 曲线出现台阶，可能是哪些原因？"],
 src:[["The Llama 3 Herd of Models",U.llama3],["Machine Learning Engineering Open Book",U.stas],["Smol Training Playbook",U.smol],["Training Marin 32B",U.marin]]},

];
var UW={roadmap:"https://arxiv.org/abs/2607.06401",wam:"https://arxiv.org/abs/2607.00836",cvprtut:"https://wangywust.github.io/cvpr-tutorial-world-model/",nvwam:"https://developer.nvidia.com/blog/pretrained-to-imagine-fine-tuned-to-act-the-rise-of-world-action-models/",
  genie3:"https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/",genie4:"https://deepmind.google/blog/genie-4-a-new-generation-of-world-simulation/",waymo:"https://waymo.com/blog/2026/02/the-waymo-world-model-a-new-frontier-for-autonomous-driving-simulation",cosmos3:"https://arxiv.org/abs/2606.02800",cookbook:"https://github.com/nvidia-cosmos/cosmos-cookbook",cosmosac:"https://docs.nvidia.com/cosmos/2.2.0/predict2.5/post-training/video2world_action-conditioned.html",matrix:"https://arxiv.org/abs/2508.13009",
  vjepa2:"https://arxiv.org/abs/2506.09985",vjepa21:"https://arxiv.org/abs/2603.14482",vjrepo:"https://github.com/facebookresearch/vjepa2",lewm:"https://arxiv.org/abs/2603.19312",lewmcode:"https://github.com/lucas-maes/le-wm",
  dreamer4:"https://arxiv.org/abs/2509.24527",dreamer4p:"https://danijar.com/project/dreamer4/",dreamerv3:"https://github.com/danijar/dreamerv3",selfforcing:"https://arxiv.org/abs/2506.08009",ssm:"https://arxiv.org/abs/2505.20171",
  dreamzero:"https://arxiv.org/abs/2602.15922",gr00t2:"https://research.nvidia.com/labs/gear/gr00t-2",veoeval:"https://arxiv.org/abs/2512.10675",
  gencast:"https://doi.org/10.1038/s41586-024-08252-9",wn2:"https://arxiv.org/abs/2506.14285",wnrepo:"https://github.com/google-deepmind/weathernext",wn3:"https://arxiv.org/abs/2609.03582",aurora:"https://github.com/microsoft/aurora",earth2:"https://huggingface.co/blog/nvidia/earth-2-open-models",e2studio:"https://github.com/NVIDIA/earth2studio",wb2:"https://arxiv.org/abs/2308.15560",spreadskill:"https://arxiv.org/abs/2205.00865",rmmd:"https://arxiv.org/abs/2606.30414",
  rlvrw:"https://arxiv.org/abs/2505.13934",grnd:"https://arxiv.org/abs/2512.01952",compass:"https://arxiv.org/abs/2602.09022",smartr1:"https://arxiv.org/abs/2509.23993",flowgrpo:"https://arxiv.org/abs/2505.05470",omnidreams:"https://arxiv.org/abs/2606.03159",
  piqv:"https://arxiv.org/abs/2606.18943",wmbench:"https://arxiv.org/abs/2502.20694",wiw:"https://arxiv.org/abs/2510.18135",whatif:"https://arxiv.org/abs/2605.27589",
  flowatc:"https://arxiv.org/abs/2609.16528",v2tatc:"https://arxiv.org/abs/2608.28981",maiformer:"https://arxiv.org/abs/2509.21004",ditsg:"https://arxiv.org/abs/2610.16959",twin:"https://arxiv.org/abs/2601.03113",avlmm:"https://arxiv.org/abs/2601.09105",
  opensky:"https://openskynetwork.github.io/opensky-api/trino.html",traffic:"https://github.com/xoolive/traffic",openap:"https://github.com/junzis/openap",bluesky:"https://github.com/TUDelft-CNS-ATM/bluesky",pymodes:"https://github.com/junzis/pyModeS",hrrr:"https://registry.opendata.aws/noaa-hrrr-pds",mrms:"https://registry.opendata.aws/noaa-mrms-pds/",sevir:"https://registry.opendata.aws/sevir/",era5:"https://github.com/google-research/arco-era5",ntsb:"https://data.ntsb.gov/avdata/",asrs:"https://asrs.arc.nasa.gov/search/database.html"};

NODES.push(
{id:"w1",code:"W1",track:"w",region:"World model",short:"五条路线",title:"World model 全景：五条路线",depth:"懂原理",
 goal:"能说清 2026 年 world model 的五条主流路线：交互式生成视频、潜空间预测（JEPA）、model-based RL、world-action model、天气等物理场模型。每条预测什么、靠什么控制、代表系统是谁、权重是否开放，以及哪条和航空最相关。",
 boss:"把“视频好看”当成“懂物理”",loot:"一张五条路线的对比表",adv:"",d:"wroutes",
 cap:"自动轮播五条路线，也可以点任意一条查看。标“航空相关”的是和航空项目最近的路线。",
 find:["先读综述 "+A("A Definition and Roadmap for World Models",UW.roadmap)+"（2026-07），再看教程 "+A("From World Models to World Action Models",UW.wam)+" 和 "+A("CVPR 2026 world model tutorial",UW.cvprtut)+"。",
  "每条路线读一篇旗舰：交互式模拟器 "+A("Genie 3",UW.genie3)+" 和 "+A("Genie 4",UW.genie4)+"（2026-10），开放权重的 "+A("Cosmos 3",UW.cosmos3)+"；潜空间 "+A("V-JEPA 2",UW.vjepa2)+"；model-based RL "+A("Dreamer 4",UW.dreamer4)+"；world-action model "+A("DreamZero",UW.dreamzero)+"；天气 "+A("GenCast",UW.gencast)+"。",
  "NVIDIA 的 "+A("world-action model 长文",UW.nvwam)+"（2026-06）讲清了“先学会想象，再学会行动”这条线。",
  "公司博客要打折看："+A("Genie 4",UW.genie4)+" 和 "+A("Waymo World Model",UW.waymo)+" 的博客都没有给出定量评测。"],
 ex:["填一张表：每条路线一行，列是预测对象、动作条件、架构家族、训练数据量、权重是否开放、对航空的用法。",
  "读 "+A("World-in-World",UW.wiw)+"（ICLR 2026 oral）：闭环测试里，画面质量不能预测任务成功；在动作-观测数据上做后训练，比换更大的生成器更有用。"],
 quiz:["JEPA 为什么不重建像素？代价是什么？","Genie 这类交互式模拟器和 Cosmos 这类开放模型，各适合什么场景？","为什么画面越逼真，不等于越懂物理？"],
 src:[["A Definition and Roadmap for World Models",UW.roadmap],["From World Models to World Action Models",UW.wam],["Genie 3",UW.genie3],["Genie 4",UW.genie4],["Cosmos 3",UW.cosmos3],["V-JEPA 2",UW.vjepa2],["Dreamer 4",UW.dreamer4],["DreamZero",UW.dreamzero],["GenCast",UW.gencast],["World-in-World",UW.wiw]]},
{id:"w2",code:"W2",track:"w",region:"World model",short:"架构与预训练",title:"架构与预训练：生成式和潜空间两大家族",depth:"能动手（小规模）",
 goal:"懂生成式 world model（扩散或 flow matching、自回归 token、block-causal transformer）和潜空间预测（JEPA：预测表征而不是像素）怎么训，动作条件怎么接进去；懂长时 rollout 为什么越滚越偏，以及 Self Forcing、shortcut forcing、状态空间记忆这些对策。",
 boss:"长时 rollout 的误差累积",loot:"单卡训一个小 world model，画出误差随步数增长的曲线",adv:"",d:"werr",
 cap:"<span class=\"tag-illu\">示意</span>曲线形状只用来说明 exposure bias，不对应具体模型。",
 find:[A("LeWorldModel",UW.lewm)+"（LeCun、Balestriero，2026-03）：约 1500 万参数，单卡几小时训完，规划比基于大模型的 world model 快 48 倍；"+A("代码",UW.lewmcode)+"公开，最适合入门动手。",
  A("Dreamer 4",UW.dreamer4)+"（"+A("项目页",UW.dreamer4p)+"）：block-causal transformer 加 shortcut forcing，单卡实时；入门先跑 "+A("DreamerV3",UW.dreamerv3)+" 的官方代码。",
  A("V-JEPA 2",UW.vjepa2)+" 和 "+A("V-JEPA 2.1",UW.vjepa21)+"："+A("代码和权重（MIT）",UW.vjrepo)+"。",
  "长时一致性："+A("Self Forcing",UW.selfforcing)+"（训练时就用自己的预测做输入，H100 上 17 fps）、"+A("状态空间 world model",UW.ssm)+"；开源实时视频模型 "+A("Matrix-Game 2.0",UW.matrix)+"。"],
 ex:["跑 LeWorldModel 或 DreamerV3，测 1、10、50 步 rollout 的误差，比较 teacher forcing 和 self forcing 两种训练方式。","把 M3 学的架构知识对到 world model 上：动作 token 怎么插进序列，block-causal 掩码长什么样。"],
 quiz:["什么是 exposure bias？Self Forcing 怎么缓解它？","JEPA 怎么防止表征塌缩？","Dreamer 怎样用 world model 在“想象”里训练策略？"],
 src:[["LeWorldModel",UW.lewm],["Dreamer 4",UW.dreamer4],["DreamerV3 code",UW.dreamerv3],["V-JEPA 2",UW.vjepa2],["V-JEPA 2.1",UW.vjepa21],["Self Forcing",UW.selfforcing],["State-space world models",UW.ssm],["Matrix-Game 2.0",UW.matrix]]},
{id:"w3",code:"W3",track:"w",region:"World model",short:"后训练",title:"World model 的后训练",depth:"主攻",
 goal:"掌握 world model 后训练的几种手段：动作条件微调、领域适配、用可验证 reward 做 RL、在 flow 和扩散模型上做 GRPO、把多个 reward 分开以防 hacking、蒸馏到实时。",
 boss:"Reward hacking：画面更好看，动作却不跟随",loot:"一次用可验证 reward 后训练 world model 的实验",adv:"★ M7、M8 练的 RL 和 reward 设计在这关直接复用",d:"wpost",
 cap:"<span class=\"tag-illu\">示意</span>曲线只示意两种 reward 组合方式的差别，思路来自 WorldCompass 和 SMART-R1。",
 find:["动作条件和领域适配："+A("Cosmos Cookbook",UW.cookbook)+" 和 "+A("Predict 2.5 动作条件后训练指南",UW.cosmosac)+"（示例单卡可跑）；"+A("OmniDreams",UW.omnidreams)+" 用 2.1 万小时驾驶数据把 Cosmos 后训练成实时闭环模拟器。",
  "RL 和可验证 reward："+A("RLVR-World",UW.rlvrw)+"（NeurIPS 2025，用预测指标当 reward）、"+A("GrndCtrl",UW.grnd)+"、"+A("WorldCompass",UW.compass)+"（交互 reward 和画质 reward 分开）、"+A("SMART-R1",UW.smartr1)+"（交通仿真，SFT → RFT → SFT 交替；ICLR 2026，投稿时 Waymo Sim Agents 榜首，0.7858）。",
  "在 flow 和扩散模型上做 GRPO："+A("Flow-GRPO",UW.flowgrpo)+" 把确定性的 ODE 采样改成 SDE，组内的样本才有差异可比。",
  "蒸馏："+A("RMMD",UW.rmmd)+" 用 CRPS 当 reward 蒸馏 GenCast：快 7.5 倍，93% 的变量超过老师，校准更好。这是和航空 reward 最接近的先例。"],
 ex:["按 Cosmos 的动作条件指南在 Bridge 数据上跑通一次后训练。","在一个小的轨迹 world model 上实现 Flow-GRPO：reward 用预测误差和物理约束，分开计算、分别监控。"],
 quiz:["为什么 flow 和扩散模型不能直接套 GRPO？","多个 reward 为什么要分开约束，而不是加权求和？","SMART-R1 为什么让 SFT 和 RFT 交替进行？"],
 src:[["Cosmos Cookbook",UW.cookbook],["Cosmos Predict 2.5 action-conditioned post-training",UW.cosmosac],["OmniDreams",UW.omnidreams],["RLVR-World",UW.rlvrw],["GrndCtrl",UW.grnd],["WorldCompass",UW.compass],["SMART-R1",UW.smartr1],["Flow-GRPO",UW.flowgrpo],["RMMD",UW.rmmd]]},
{id:"w4",code:"W4",track:"w",region:"World model",short:"天气与概率",title:"天气与概率预测：物理场 world model",depth:"能动手",
 goal:"懂天气 foundation model：GenCast 的扩散集合预报、WeatherNext 2 用 CRPS 训练一次出 64 个成员、Aurora、NVIDIA Earth-2 的 Atlas 和 StormScope；会用 CRPS 和 spread-skill 评估概率预测；知道怎样把天气模型当成航空 world model 的条件输入。",
 boss:"只看均值误差，忽略不确定性",loot:"跑一次集合预报，算出 CRPS 和 spread-skill",adv:"★ 不确定性建模是航空 world model 的核心",d:"wcrps",
 cap:"拖动预测分布的宽度 σ，看 CRPS 怎样奖励“刚好校准”。观测按标准正态抽样，CRPS 用高斯分布的闭式公式计算。",
 find:[A("GenCast",UW.gencast)+"（Nature，2024-12）：条件扩散，0.25°、15 天的集合预报，超过 ECMWF ENS。",
  A("WeatherNext 2",UW.wn2)+" 用 CRPS 训练；"+A("代码和权重已开放",UW.wnrepo)+"，含能在免费 Colab 上跑的 1° Mini 版本。"+A("WeatherNext 3",UW.wn3)+"（2026-09）只提供服务。",
  A("Aurora",UW.aurora)+"（MIT 许可，开放代码和权重）；NVIDIA "+A("Earth-2 开放模型",UW.earth2)+"：Atlas（15 天）、StormScope（基于卫星的 0–6 小时 km 级临近预报），用 "+A("Earth2Studio",UW.e2studio)+" 跑。",
  "评估："+A("WeatherBench 2",UW.wb2)+"（CRPS）；"+A("spread-skill",UW.spreadskill)+" 接近 1 才是可靠的集合。"],
 ex:["在 Colab 上用 WeatherNext 2 Mini 跑一次集合预报，挑一个强对流天，算 CRPS 和 spread-skill。","用 Earth2Studio 跑一次 StormScope 临近预报，叠加同时段的 ADS-B 航迹，看航班怎么绕开雷暴。"],
 quiz:["为什么 CRPS 是 proper scoring rule？它和对数似然有什么不同？","spread-skill 远小于 1 说明什么？","集合预报和贝叶斯后验是什么关系？"],
 src:[["GenCast",UW.gencast],["WeatherNext 2",UW.wn2],["google-deepmind/weathernext",UW.wnrepo],["WeatherNext 3",UW.wn3],["microsoft/aurora",UW.aurora],["Earth-2 open models",UW.earth2],["Earth2Studio",UW.e2studio],["WeatherBench 2",UW.wb2],["Spread-skill",UW.spreadskill]]},
{id:"w5",code:"W5",track:"w",region:"World model",short:"航空数据",title:"航空 world model：数据、状态和动作",depth:"能动手",
 goal:"把前沿做法落到航空：状态用“每架飞机一个 token”（位置、高度、地速、航迹、垂直速率、机型），5–10 秒一步；天气作为条件（MRMS 雷达、HRRR 风场）；ADS-B 里没有管制指令，动作要靠代理：Mode S 的选定高度、要求到达时间或跑道、从数据里学出的潜动作。",
 boss:"数据许可和缺失的动作标签",loot:"一个带版本号的航空数据集和三条基线",adv:"★ 数据决定项目能不能做成",d:"wair",
 cap:"<span class=\"tag-illu\">示意</span>点任意一架飞机看它的 token；切换天气条件，看预测的集合轨迹会不会绕开雷暴。",
 find:["航空的最新工作："+A("FlowATC",UW.flowatc)+"（2026-09，在不规则采样的 ADS-B 上做条件 flow matching）、"+A("V2TATC",UW.v2tatc)+"（管制语音和轨迹的联合表征，公开了配对数据集）、"+A("MAIFormer",UW.maiformer)+"、"+A("DiTSG",UW.ditsg)+"（按要求到达时间生成多机场景）、"+A("英国航路概率数字孪生",UW.twin)+"。",
  "现状：还没有训练好的航空 world model，"+A("AviationLMM",UW.avlmm)+" 只是一个提案。这正是空白。",
  "数据和工具："+A("OpenSky Trino",UW.opensky)+"（对大学、政府和航空当局免费；个人和商业用途需要许可，先确认你能不能用）、"+A("traffic",UW.traffic)+"（MIT）、"+A("OpenAP",UW.openap)+"（机型性能，LGPL-3.0）、"+A("pyModeS",UW.pymodes)+"（解出选定高度）、"+A("BlueSky",UW.bluesky)+" 模拟器。",
  "天气和安全记录："+A("HRRR",UW.hrrr)+"、"+A("MRMS",UW.mrms)+"、"+A("SEVIR",UW.sevir)+"、"+A("ERA5（ARCO 云副本）",UW.era5)+"（2025-07 起 CC-BY 4.0）；"+A("NTSB",UW.ntsb)+"、"+A("ASRS",UW.asrs)+"。"],
 ex:["选一个终端区（SF Bay 能直接和 FlowATC、V2TATC 对比），用 traffic 清洗 ADS-B，对齐 MRMS 雷达和 HRRR 风场，做成带版本号的数据集。","三条基线：匀速外推、LSTM、flow matching。指标：minADE@20、CRPS、spread-skill、OpenAP 违规率、失去间隔率；对流天和晴天分开报。"],
 quiz:["ADS-B 里没有管制指令，“动作”从哪来？","为什么要把对流天和晴天分开评估？","每架飞机一个 token，和把空域画成图像，各有什么利弊？"],
 src:[["FlowATC",UW.flowatc],["V2TATC",UW.v2tatc],["MAIFormer",UW.maiformer],["DiTSG",UW.ditsg],["UK en-route probabilistic digital twin",UW.twin],["AviationLMM (proposal)",UW.avlmm],["OpenSky Trino",UW.opensky],["traffic",UW.traffic],["OpenAP",UW.openap],["BlueSky",UW.bluesky]]},
{id:"w6",code:"W6",track:"w",region:"World model",short:"航空项目",title:"航空 world model 项目",depth:"终点",
 goal:"做出一个以天气为条件、可被意图控制的多机空中交通 world model，用分开的可验证 reward 做 RL 后训练，并在 BlueSky 里闭环回放验证。全程只用公开数据。",
 boss:"开环指标好看，闭环一用就崩",loot:"一个公开的项目：数据集、模型、评测和 write-up",adv:"★ 这条线的终点",d:"wproj",
 cap:"点里程碑看细节；勾选的进度只保存在你这台设备的浏览器里。",
 find:[A("World-in-World",UW.wiw)+"：闭环评测，以及“动作-观测数据比更大的生成器更重要”。",A("What-If World",UW.whatif)+"：只改一个物理变量的配对干预测试，目前没有模型超过 52%。",A("SMART-R1",UW.smartr1)+" 和 "+A("WorldCompass",UW.compass)+"：SFT 和 RFT 交替、reward 分开。",A("RMMD",UW.rmmd)+"：用 CRPS 当 reward。","自己搭的最小栈：traffic 和 pyModeS 清洗 ADS-B，对齐 MRMS 和 HRRR（W5）；PyTorch 加 DDP 或 FSDP2 训练，参考 torchtitan（I2）；Flow-GRPO 式的组内采样做后训练，BlueSky 当闭环环境（W3、I5）；每次运行记录代码版本、配置、数据版本和随机种子，定期存 checkpoint（I6）。这类模型通常不大，单机多卡就能起步，用不上 LLM 的推理引擎。"],
 ex:["里程碑 1：数据集和基线（见 W5）。","里程碑 2：加天气和意图条件，做 What-If 配对测试。","里程碑 3：Flow-GRPO 或 SMART-R1 式 RL 后训练，在 BlueSky 里闭环回放。"],
 quiz:["间隔的 reward 为什么要匹配真实的失去间隔率，而不是越少越好？","开环指标和闭环表现为什么会脱节？"],
 src:[["World-in-World",UW.wiw],["What-If World",UW.whatif],["SMART-R1",UW.smartr1],["WorldCompass",UW.compass],["RMMD",UW.rmmd],["BlueSky",UW.bluesky],["OpenAP",UW.openap]]}
);
var UA={interconnects:"https://interconnects.ai/p/frontier-post-training-recipe-review",survey:"https://arxiv.org/abs/2610.28027",verl:"https://verl.readthedocs.io/en/latest/",trl:"https://huggingface.co/docs/trl/index",rollcorr:"https://verl.readthedocs.io/en/latest/algo/rollout_corr_math.html",trldist:"https://huggingface.co/docs/trl/main/en/distillation_trainer",verlopd:"https://verl.readthedocs.io/en/latest/algo/opd.html"};
function AX(id){return "https://arxiv.org/abs/"+id;}
NODES.push(
{id:"a1",code:"A1",track:"a",region:"图鉴",short:"谱系与选择",title:"算法谱系：一个目标，四个家族",depth:"能讲清",
 goal:"能在白板上画出后训练算法的谱系：它们都在优化“reward 减去对参考模型的 KL”，区别只在样本从哪来（固定数据、当前策略、老师）、信号是什么（偏好对、可验证 reward、老师的 logits）、要加载几个模型。拿到一个新问题，能按手里的信号选路线。",
 boss:"名词太多，分不清谁是谁的变体",loot:"一张能默写的谱系图，加一张“信号 → 算法”的选择表",adv:"",d:[["谱系","atree"],["怎么选","apick"]],
 cap:"「谱系」自动轮换筛选条件，也可以点任一算法看卡片；「怎么选」按你手里的训练信号给出路线和实际例子。",
 find:[A("rlhfbook",U.rlhfbook)+" 在 2026 年 7 月出版，第 12 章补上了在线蒸馏和自蒸馏，是最好的单一索引。",
  A("Interconnects 的 2026 前沿后训练配方回顾",UA.interconnects)+"（2026-06-16，和 Finbarr Timbers 对谈）；"+A("Pan 2026",UA.survey)+" 逐份对照了 13 个大型开源模型的技术报告和 7 个 RL 框架的代码，可以直接查“谁用了什么”。",
  "判断一个新算法值不值得花时间：看它改了 loss 的哪一项（A3 的解剖图），再看有没有大模型技术报告真正采用。只在一个模型家族上验证过的，先放进待验证。",
  "框架是最诚实的清单："+A("verl",UA.verl)+"、"+A("TRL",UA.trl)+"。一个算法进了主流框架、有人在 issue 里讨论它的超参，才算经过了实践。"],
 ex:["默写谱系图：四个家族各写出两三个代表，标出每个要加载哪几个模型、在线还是离线。","选三份 2026 年的技术报告（比如 DeepSeek-V4、Kimi K3、Olmo 3），各画一张后训练流水线：每一段用的算法、reward 来源、有没有蒸馏。"],
 quiz:["PPO、GRPO、DPO、在线蒸馏各要加载哪几个模型？","为什么说 DPO、拒绝采样和在线蒸馏都在解同一个带 KL 正则的 reward 最大化问题？","手里只有一个更强的老师和一堆没有标准答案的题目，你会怎么做？","2026 年前沿模型为什么转向“先训多个专家，再多教师在线蒸馏”？"],
 src:[["RLHF and Post-Training Book",U.rlhfbook],["Interconnects：Frontier post-training recipe review",UA.interconnects],["Pan 2026：From RL Papers to Framework Code",UA.survey],["verl",UA.verl],["TRL",UA.trl]]},
{id:"a2",code:"A2",track:"a",region:"图鉴",short:"偏好优化",title:"偏好优化：DPO 和它的变体",depth:"能动手",
 goal:"能从 RLHF 目标推出 DPO；说清 IPO、KTO、ORPO、SimPO 各改了什么、要什么数据；知道 DPO 离线带来的问题（不探索、likelihood displacement、长度偏差）和 online DPO 怎么修；对“DPO 还是 PPO”有基于证据的看法。",
 boss:"偏好数据和当前策略之间的分布差",loot:"一次手推的 DPO，加一次离线 DPO 和 online DPO 的对比",adv:"",d:[["DPO 推导","adpo"],["图鉴卡","cards_pref"]],
 cap:"「DPO 推导」自动逐步播放，可点任一步；下方曲线是<span class=\"tag-illu\">示意</span>，现象出自 Razin et al.；「图鉴卡」点算法看细节。",
 find:[A("DPO 原论文",U.dpo)+"的附录推导自己推一遍；"+A("rlhfbook",U.rlhfbook)+" 的直接对齐一章把 IPO、KTO、ORPO、SimPO 放在一起讲。",
  "结论要看对比实验："+A("Xu et al. 2024",AX("2404.10719"))+"（调好的 PPO 在各任务上都赢 DPO）、"+A("Ivison et al. 2024",AX("2406.09279"))+"（数据比算法重要）、"+A("Tülu 3",U.tulu3)+"（长度归一化的 DPO 反而赢了 PPO）。",
  "DPO 的失效模式："+A("Razin et al.",AX("2410.08847"))+"（chosen 的概率也会下降）、"+A("Park et al.",AX("2403.19159"))+"（长度被利用）。"],
 ex:["同一份偏好数据上跑 DPO、SimPO 和 KTO（把成对数据拆成单条），比较效果和回答长度。","做一次 online DPO：每轮用当前模型采样，让 RM 或评委标出偏好对；和离线 DPO 对比，同时画出 chosen、rejected 的 log 概率曲线。"],
 quiz:["推导 DPO：Z(x) 为什么能消掉？","DPO 为什么是离线的？离线带来什么问题？","SimPO 为什么可以不要参考模型？代价是什么？","KTO 适合什么样的数据？","有人说“DPO 已经过时了”，你怎么回应？"],
 src:[["DPO",U.dpo],["IPO",AX("2310.12036")],["KTO",AX("2402.01306")],["ORPO",AX("2403.07691")],["SimPO",AX("2405.14734")],["OAIF（online DPO）",AX("2402.04792")],["Is DPO Superior to PPO?",AX("2404.10719")],["Unpacking DPO and PPO",AX("2406.09279")],["Likelihood Displacement",AX("2410.08847")],["Disentangling Length from Quality",AX("2403.19159")]]},
{id:"a3",code:"A3",track:"a",region:"图鉴",short:"策略梯度",title:"策略梯度家族：PPO 之后的每个变体",depth:"主攻",
 goal:"能在同一个 GRPO 公式上指出每个变体改了哪一项：优势（critic、组内、留一、全局）、比率（按 token、按序列、截断权重）、clip（对称、clip-higher、软门控、屏蔽）、平均方式、KL、数据过滤；知道 2026 年的默认骨架，以及训推不一致、entropy 塌缩这些补丁。",
 boss:"训练中途崩掉，却不知道是哪一项引起的",loot:"一张“变体 × loss 组件”对照表，加自己实现的两个变体",adv:"★ 后训练算法的核心",d:[["loss 解剖","aloss"],["图鉴卡","cards_pg"]],
 cap:"「loss 解剖」自动轮播八个算法，红色是相对 GRPO 改动的部分，也可以点任一算法；「图鉴卡」还收了训推不一致、entropy 控制和异步 RL 这些补丁。",
 find:["读每个变体时只问一个问题：它改了公式的哪一项，为什么。原文："+A("PPO",AX("1707.06347"))+"、"+A("RLOO",AX("2402.14740"))+"、"+A("GRPO",U.dsmath)+"、"+A("Dr. GRPO",U.drgrpo)+"、"+A("DAPO",U.dapo)+"、"+A("VAPO",AX("2504.05118"))+"、"+A("GSPO",U.gspo)+"、"+A("CISPO（MiniMax-M1）",AX("2506.13585"))+"。",
  A("ScaleRL",AX("2510.13786"))+"（Meta）在同一套设置下比较了这些选择：多数只影响效率、不影响上限；CISPO、GSPO 的上限高于 DAPO。",
  "训推不一致："+A("verl 的 rollout correction 文档",UA.rollcorr)+"、"+A("IcePop",AX("2510.18855"))+"；entropy："+A("Clip-Cov / KL-Cov",AX("2505.22617"))+"、"+A("ProRL",U.prorl)+"。",
  "看真实超参：DeepSeek-V3.2 和 Kimi K2 技术报告的 RL 章节，再去 verl 找对应的 config。"],
 ex:["在 M7 手写的 GRPO 上逐项切换：除不除 std、按 token 还是按序列平均、clip-higher、CISPO 式权重。每次只改一项，记录 entropy、回答长度和准确率。","故意制造训推不一致（rollout 用 bf16，训练用 fp32），看两边 log 概率的差，再加上 TIS 修正。"],
 quiz:["GRPO 为什么能去掉 critic？VAPO 为什么又把它加回来？","PPO 的 clip 为什么会导致 entropy 塌缩？clip-higher 和 CISPO 各怎么解决？","GSPO 为什么按序列算比率？这和 MoE 有什么关系？","rollout 引擎和训练引擎算出的概率不一样，会出什么问题，怎么修？","KL 放在 reward 里和放在 loss 里有什么区别？为什么很多推理 RL 直接去掉 KL？"],
 src:[["PPO",AX("1707.06347")],["RLOO",AX("2402.14740")],["DeepSeekMath（GRPO）",U.dsmath],["Dr. GRPO",U.drgrpo],["DAPO",U.dapo],["VAPO",AX("2504.05118")],["GSPO",U.gspo],["MiniMax-M1（CISPO）",AX("2506.13585")],["ScaleRL",AX("2510.13786")],["IcePop",AX("2510.18855")],["Clip-Cov / KL-Cov",AX("2505.22617")],["AReaL",AX("2505.24298")]]},
{id:"a4",code:"A4",track:"a",region:"图鉴",short:"蒸馏与自训练",title:"蒸馏与自训练：向老师学，向自己学",depth:"能动手",
 goal:"分清离线蒸馏、在线蒸馏（OPD）、多教师在线蒸馏和自蒸馏；能解释正向和反向 KL 的区别，以及为什么在线蒸馏的信号比 RL 密；知道拒绝采样（STaR、RFT、ReST-EM）是只用正样本的 EM；知道什么时候蒸馏、什么时候必须做 RL。",
 boss:"老师自信地答错，学生跟着错",loot:"一次 OPD 复现，加一张 SFT、OPD、RL 的成本和效果对比",adv:"★ 反向 KL 就是变分推断的目标",d:[["信号密度","adense"],["正向 vs 反向 KL","akl"],["图鉴卡","cards_dist"]],
 cap:"「信号密度」<span class=\"tag-illu\">示意</span>同一条错误回答在 RL 和在线蒸馏下各得到什么信号；「正向 vs 反向 KL」用一个高斯去拟合双峰分布，结果是数值算出来的；「图鉴卡」包括拒绝采样一族。",
 find:[A("Thinking Machines 的 On-Policy Distillation",U.opd)+" 是最清楚的入门，配 "+A("Tinker cookbook",U.tinker)+" 可以复现；"+A("Qwen3 技术报告",AX("2505.09388"))+"有同一底座上 OPD 和 RL 的成本对比。",
  "多教师在线蒸馏看 "+A("MiMo-V2-Flash",U.mimo)+"、"+A("DeepSeek-V4",AX("2606.19348"))+"（十个以上老师，全词表 logit 蒸馏）、"+A("Kimi K3",AX("2607.24653"))+"（九个专家）的后训练章节。Interconnects 说这是 2026 前沿的共同模式，但也提到有实验室没用。",
  "什么时候 OPD 不灵："+A("Rethinking OPD",AX("2604.13016"))+"（老师得真有新能力、思考方式要相近）、"+A("TGOPD",AX("2609.02998"))+"（先验证老师再蒸馏）。自蒸馏："+A("OPSD",AX("2601.18734"))+"、"+A("SDFT",AX("2601.19897"))+"、"+A("SDPO",AX("2601.20802"))+"，以及在 thinking 模型上失效的"+A("反例",AX("2607.05184"))+"。",
  "工具："+A("TRL 的蒸馏 trainer",UA.trldist)+"（GKD、GOLD，以及实验性的自蒸馏）；"+A("verl 的 OPD 文档",UA.verlopd)+"。"],
 ex:["用 Tinker cookbook 或 verl 复现一次 OPD：同一个学生分别做 SFT 蒸馏、OPD 和 RL，记录 GPU 小时、AIME 分数和 pass@k。","在 GSM8K 上做三轮 STaR 或 RFT，看第几轮开始收益递减。"],
 quiz:["正向 KL 和反向 KL 哪个 mode-covering、哪个 mode-seeking？SFT 和 OPD 各对应哪一个？","为什么 OPD 的信号比 RL 密？它和 PRM 有什么关系？","拒绝采样微调为什么可以看成 EM？它和 GRPO 最大的区别是什么？","什么情况下 OPD 不如 RL？","自蒸馏的老师从哪来？为什么它在 thinking 模型上容易失效？"],
 src:[["On-Policy Distillation",U.opd],["Qwen3",AX("2505.09388")],["GKD",AX("2306.13649")],["MiniLLM",AX("2306.08543")],["MiMo-V2-Flash",U.mimo],["DeepSeek-V4",AX("2606.19348")],["Kimi K3",AX("2607.24653")],["Rethinking OPD",AX("2604.13016")],["OPSD",AX("2601.18734")],["SDFT",AX("2601.19897")],["SDPO",AX("2601.20802")],["STaR",AX("2203.14465")],["ReST-EM",AX("2312.06585")]]},
{id:"a5",code:"A5",track:"a",region:"图鉴",short:"Reward 模型",title:"Reward 模型图鉴：信号从哪来",depth:"能讲清",
 goal:"说清 Bradley-Terry RM、PRM、生成式 RM、rubric、RLAIF 和程序 verifier 各在什么时候用、为什么会被 hack；知道 2026 年前沿模型怎么把它们组合起来（规则 verifier、rubric、生成式 RM 混用）。",
 boss:"Reward model 被策略钻空子",loot:"同一批回答分别用 ORM、PRM 和生成式评委打分的对比",adv:"",d:[["ORM vs PRM","aprm"],["图鉴卡","cards_rm"]],
 cap:"「ORM vs PRM」<span class=\"tag-illu\">示意</span>同一道错题在三种打分方式下的结果，分数是示意；PRM 和 ORM 的真实对比数字见卡片。",
 find:[A("InstructGPT",AX("2203.02155"))+" 的 RM 部分，加 "+A("Gao et al. 2022",U.gao)+"：RM 怎么训，为什么会被过度优化。",
  A("Let's Verify Step by Step",AX("2305.20050"))+" 和 "+A("Math-Shepherd",AX("2312.08935"))+"：PRM 的两种标注方法；再看 "+A("DeepSeek-R1",U.r1)+" 为什么在大规模 RL 里放弃 PRM。",
  "生成式 RM 和 rubric："+A("GenRM",AX("2408.15240"))+"、"+A("DeepSeek-GRM",AX("2504.02495"))+"、"+A("Rubrics as Rewards",AX("2507.17746"))+"；被 hack 的案例看 "+A("CHERRL",AX("2606.04923"))+" 和 M8 里的 One Token to Fool。",
  "前沿怎么组合：DeepSeek-V3.2 和 V4、GLM-5、Kimi K3 技术报告的 reward 章节。"],
 ex:["在同一批数学回答上训一个 ORM 和一个 Math-Shepherd 式的 PRM，比较 best-of-n 重排的效果。","给一个开放式任务写 rubric，用 LLM 评委打分做 RL，把模型找到的每一种 hack 记下来。"],
 quiz:["Bradley-Terry RM 为什么只学到分数之差？这和它被 hack 有什么关系？","PRM 比 ORM 好在哪？DeepSeek-R1 为什么还是放弃了它？","生成式 RM 比标量 RM 贵，换来了什么？","什么时候用规则 verifier，什么时候用 rubric 评委？"],
 src:[["InstructGPT",AX("2203.02155")],["Gao et al. 2022",U.gao],["Let's Verify Step by Step",AX("2305.20050")],["Math-Shepherd",AX("2312.08935")],["GenRM",AX("2408.15240")],["DeepSeek-GRM",AX("2504.02495")],["Rubrics as Rewards",AX("2507.17746")],["Constitutional AI",AX("2212.08073")],["Tülu 3",U.tulu3]]}
);
var AORD=["a1","a2","a3","a4","a5"];
var BY={};NODES.forEach(function(n){BY[n.id]=n;});
var ORDER=["m1","m2","m3","i1","m4","i2","m5","m6","i3","m7","i4","m8","i5","m9","m10","i6"];
var WORD=["w1","w2","w3","w4","w5","w6"],FORD=[];
var PRE={w:["m3","m4","m7","m10","i1","i2"]};
var PHASES=[["①","全景","先看清一个模型怎么从数据走到上线",["m1"]],["②","地基","能力从哪来，算力和显存花在哪",["m2","m3","i1","m4","i2","m5"]],["③","后训练","后训练做深，补上 RL 依赖的 infra",["m6","i3","m7","i4","m8","i5","m9"]],["④","评测与集群","判断提升算不算数；实验跑得稳，断了能接上",["m10","i6"]]];

/* ---------- state ---------- */
var KEY="yp-learning-route-v1";
function load(){try{var s=JSON.parse(localStorage.getItem(KEY)||"{}");return{done:Array.isArray(s.done)?s.done:[],kit:Array.isArray(s.kit)?s.kit:[]};}catch(e){return{done:[],kit:[]};}}
var state=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
function isDone(id){return state.done.indexOf(id)>=0;}
function firstUndone(){for(var i=0;i<ORDER.length;i++){if(!isDone(ORDER[i])){return ORDER[i];}}return "";}

/* ---------- map ---------- */
var REG=[["全局",["m1"],"--r5",[104,142]],["预训练",["m2","m3","m4"],"--r1",[285,80]],["中期训练",["m5"],"--r4",[462,128]],["后训练",["m6","m7","m8","m9"],"--r2",[685,68]],["评测",["m10"],"--r3",[900,72]],["Infra 线",["i1","i2","i3","i4","i5","i6"],"--r6",[300,392]]];
function layout(narrow){
  if(!narrow){
    return{w:1000,h:575,sx:1.35,sy:.85,
      P:{S:[40,330],G:[962,300],m1:[112,205],m2:[198,122],m3:[285,196],m4:[372,112],m5:[462,190],m6:[552,112],m7:[642,186],m8:[732,108],m9:[818,182],m10:[900,112],i1:[232,468],i2:[372,408],i3:[512,490],i4:[642,420],i5:[762,495],i6:[872,430]},
      trails:[["S","m1","m2","m3","m4","m5","m6","m7","m8","m9","m10","G"],["S","i1","i2","i3","i4","i5","i6","G"]],
      links:[["i1","m3"],["i2","m4"],["i3","m7"],["i4","m7"],["i5","m8"],["i6","m10"]],
      gl:{x:950,y:268,"text-anchor":"end"},hills:[[700,300,6,40],[240,330,4,34]]};
  }
  var P={S:[180,44]},xs=[110,250,120,245,115,250,120,245,115,240],k;
  for(k=0;k<10;k++){P["m"+(k+1)]=[xs[k],124+k*86];}
  P.S2=[180,985];
  for(k=0;k<6;k++){P["i"+(k+1)]=[xs[k],1060+k*86];}
  P.G=[180,1600];
  return{w:360,h:1660,sx:1,sy:1.3,P:P,trails:[["S","m1","m2","m3","m4","m5","m6","m7","m8","m9","m10","S2","i1","i2","i3","i4","i5","i6","G"]],links:[],gl:{x:180,y:1638,"text-anchor":"middle"},hills:[[180,420,4,40],[180,1250,4,36]]};
}
function segs(pts){
  var out=[];
  for(var i=0;i<pts.length-1;i++){
    var p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;
    var c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];
    out.push(" C"+c1[0].toFixed(1)+" "+c1[1].toFixed(1)+" "+c2[0].toFixed(1)+" "+c2[1].toFixed(1)+" "+p2[0]+" "+p2[1]);
  }
  return out;
}
function renderMap(){
  var host=$("#map-host");if(!host){return;}
  var w=host.clientWidth||1000,narrow=w<640,L=layout(narrow),P=L.P;
  host.innerHTML="";
  var svg=S("svg",{viewBox:"0 0 "+L.w+" "+L.h,role:"group","aria-label":"两条路线的关卡地图"},host);
  L.hills.forEach(function(h){
    for(var k=1;k<=h[2];k++){
      var d="";
      for(var i=0;i<=72;i++){var th=i/72*Math.PI*2,R=k*h[3]*(1+0.13*Math.sin(3*th+k*0.7)+0.06*Math.sin(5*th+1.3));d+=(i?"L":"M")+(h[0]+R*Math.cos(th)*L.sx).toFixed(1)+" "+(h[1]+R*Math.sin(th)*L.sy).toFixed(1);}
      S("path",{d:d+"Z","class":"m-contour"},svg);
    }
  });
  var rlabs=[];
  REG.forEach(function(r){
    var pts=r[1].map(function(id){return P[id];}),xs=pts.map(function(p){return p[0];}),ys=pts.map(function(p){return p[1];});
    var x0=Math.min.apply(null,xs),x1=Math.max.apply(null,xs),y0=Math.min.apply(null,ys),y1=Math.max.apply(null,ys);
    var rx=narrow?170:(x1-x0)/2+58,ry=(y1-y0)/2+(narrow?50:52),cx=narrow?180:(x0+x1)/2,cy=(y0+y1)/2;
    S("ellipse",{cx:cx,cy:cy,rx:rx,ry:ry,"class":"m-region",style:"fill:var("+r[2]+")"},svg);
    var lp=narrow?[24,cy-ry+24]:r[3];
    rlabs.push([lp[0],lp[1],r[0]]);
  });
  rlabs.forEach(function(l){txt(svg,l[0],l[1],l[2],"m-rlab",narrow?"start":"middle");});
  L.links.forEach(function(l){var a=P[l[0]],b=P[l[1]];S("path",{d:"M"+a[0]+" "+(a[1]-20)+" L"+b[0]+" "+(b[1]+22),"class":"m-link"},svg);});
  L.trails.forEach(function(tr){
    var pts=tr.map(function(id){return P[id];}),sg=segs(pts);
    S("path",{d:"M"+pts[0][0]+" "+pts[0][1]+sg.join(""),"class":"m-trail"+(RM?"":" anim")},svg);
    sg.forEach(function(s,k){var a=tr[k],b=tr[k+1],won=(BY[a]&&isDone(a))||((a==="S"||a==="S2")&&BY[b]&&isDone(b));if(won){S("path",{d:"M"+pts[k][0]+" "+pts[k][1]+s,"class":"m-won"},svg);}});
  });
  S("circle",{cx:P.S[0],cy:P.S[1],r:9,"class":"m-startring"},svg);S("circle",{cx:P.S[0],cy:P.S[1],r:4.5,"class":"m-start"},svg);
  txt(svg,narrow?P.S[0]+16:P.S[0]-6,narrow?P.S[1]+4:P.S[1]+30,"你在这里","m-startlab",narrow?"start":"start");
  if(P.S2){S("rect",{x:P.S2[0]-6,y:P.S2[1]-6,width:12,height:12,transform:"rotate(45 "+P.S2[0]+" "+P.S2[1]+")","class":"m-s2"},svg);txt(svg,P.S2[0]+16,P.S2[1]+4,"Infra 线","m-startlab","start");}
  var gx=P.G[0],gy=P.G[1];
  ln(svg,gx,gy+14,gx,gy-16,"m-pole");S("path",{d:"M"+gx+" "+(gy-16)+" L"+(gx+18)+" "+(gy-10)+" L"+gx+" "+(gy-4)+" Z","class":"m-flag"},svg);
  var gl=S("a",{href:"#w1","aria-label":"下一站：World model 线"},svg);var gt=S("text",L.gl,gl);gt.setAttribute("class","m-goallab");gt.textContent="下一站：World model 线";
  var cur=firstUndone();
  NODES.forEach(function(s){
    if(s.track!=="m"&&s.track!=="i"){return;}
    var id=s.id,x=P[id][0],y=P[id][1],done=isDone(id),sq=s.track==="i";
    var a=S("a",{href:"#"+id,"class":"node"+(done?" done":"")+(id===cur?" cur":""),"aria-label":s.code+" "+s.title+(done?"（已攻克）":"")},svg);
    if(id===cur){if(sq){S("rect",{x:x-24,y:y-24,width:48,height:48,rx:10,"class":"halo"+(RM?"":" anim")},a);}else{S("circle",{cx:x,cy:y,r:24,"class":"halo"+(RM?"":" anim")},a);}}
    if(sq){S("rect",{x:x-19,y:y-19,width:38,height:38,rx:8,"class":"disc"},a);}else{S("circle",{cx:x,cy:y,r:19,"class":"disc"},a);}
    var tn=S("text",{x:x,y:y,"class":"num"},a);tn.textContent=done?"✓":s.code;
    if(s.adv){S("circle",{cx:x+16,cy:y-16,r:8,"class":"starbg"},a);var ts=S("text",{x:x+16,y:y-16,"class":"star"},a);ts.textContent="★";}
    var lb=narrow?(x<180?{x:x+30,y:y+5,"text-anchor":"start"}:{x:x-30,y:y+5,"text-anchor":"end"}):{x:x,y:y+40,"text-anchor":"middle"};
    var tl=S("text",lb,a);tl.setAttribute("class","lab");tl.textContent=s.short;
  });
  renderPhases();renderMini("w");
}
function codeLinks(ids){return ids.map(function(id){var n=BY[id];return '<a href="#'+id+'" class="'+({i:"i",w:"w",f:"f",a:"a"}[n.track]||"")+(isDone(id)?" done":"")+'" title="'+esc(n.title)+'">'+n.code+'</a>';}).join("");}
function renderPhases(){
  $("#phases").innerHTML=PHASES.map(function(p){return '<div class="phase"><div class="ph-h"><span class="ph-n">'+p[0]+'</span><span class="ph-t">'+p[1]+'</span></div><div class="ph-d">'+p[2]+'</div><div class="codes">'+codeLinks(p[3])+'</div></div>';}).join("")+
    '<div class="phase spec"><div class="ph-h"><span class="ph-n">⑤</span><span class="ph-t">World model 线：打完 ③ 之后进入</span></div><span class="ph-d">主流路线 → 后训练 → 天气和概率 → 航空数据 → 航空项目</span><div class="codes">'+codeLinks(WORD)+'</div></div>'+
    '<div class="phase spec"><div class="ph-h"><span class="ph-n">◇</span><span class="ph-t">自己搭：Infra 线的落地顺序</span></div><span class="ph-d">单卡跑得快 → 多卡放得下 → rollout 够快 → RL 稳定 → 环境能并发 → 断了能接上</span><div class="codes">'+codeLinks(["i1","i2","i3","i4","i5","i6"])+'</div></div>'+
    '<div class="phase spec"><div class="ph-h"><span class="ph-n">◎</span><span class="ph-t">算法图鉴：打 ③ 时随时翻</span></div><span class="ph-d">PPO、DPO、GRPO 及变体、在线蒸馏、reward 模型，并排对比</span><div class="codes">'+codeLinks(AORD)+'</div></div>';
  $("#pre-w").innerHTML=codeLinks(PRE.w);
}
function renderMini(tr){
  var host=$("#mini-"+tr);if(!host){return;}
  var ids=tr==="w"?WORD:FORD,nar=miniNarrow(),W=nar?320:480,H=nar?372:196,P=nar?[[70,52],[250,108],[70,164],[250,220],[70,276],[250,332]]:[[46,128],[124,68],[202,128],[280,68],[358,128],[434,68]];
  host.innerHTML="";
  var svg=S("svg",{viewBox:"0 0 "+W+" "+H,role:"group","aria-label":"World model 线关卡"},host);
  S("rect",{x:6,y:24,width:W-12,height:H-30,rx:18,"class":"m-region",style:"fill:var("+(tr==="w"?"--r3":"--r1")+")"},svg);
  var sg=segs(P);
  S("path",{d:"M"+P[0][0]+" "+P[0][1]+sg.join(""),"class":"m-trail"+(RM?"":" anim")},svg);
  sg.forEach(function(s,k){if(isDone(ids[k])){S("path",{d:"M"+P[k][0]+" "+P[k][1]+s,"class":"m-won"},svg);}});
  var cur="";for(var i=0;i<ids.length;i++){if(!isDone(ids[i])){cur=ids[i];break;}}
  ids.forEach(function(id,k){
    var s=BY[id],x=P[k][0],y=P[k][1],done=isDone(id);
    var a=S("a",{href:"#"+id,"class":"node t"+tr+(done?" done":"")+(id===cur?" cur":""),"aria-label":s.code+" "+s.title+(done?"（已攻克）":"")},svg);
    if(id===cur){S("circle",{cx:x,cy:y,r:24,"class":"halo"+(RM?"":" anim")},a);}
    S("circle",{cx:x,cy:y,r:19,"class":"disc"},a);
    var tn=S("text",{x:x,y:y,"class":"num"},a);tn.textContent=done?"✓":s.code;
    if(k===ids.length-1){ln(svg,x+16,y-14,x+16,y-38,"m-pole");S("path",{d:"M"+(x+16)+" "+(y-38)+" l14 5 l-14 5 Z","class":"m-flag"},svg);}
    else if(s.adv){S("circle",{cx:x+16,cy:y-16,r:8,"class":"starbg"},a);txt(a,x+16,y-16,"★","star");}
    var tl=S("text",nar?(x<160?{x:x+28,y:y+5,"text-anchor":"start"}:{x:x-28,y:y+5,"text-anchor":"end"}):{x:x,y:y+38,"text-anchor":"middle"},a);tl.setAttribute("class","lab");tl.textContent=s.short;
  });
}
function miniNarrow(){var h=$("#mini-w");return !!h&&h.clientWidth>0&&h.clientWidth<420;}

/* ---------- header + tabs ---------- */
function renderMeter(){
  function cnt(a){return a.filter(isDone).length;}
  function pips(a){return a.map(function(id){return '<span class="pip'+(BY[id].track==="i"?" i":"")+(isDone(id)?" on":"")+'"></span>';}).join("");}
  $("#meter").innerHTML='<span>主线 <b>'+cnt(ORDER)+'</b>/'+ORDER.length+' · W <b>'+cnt(WORD)+'</b>/6 · 图鉴 <b>'+cnt(AORD)+'</b>/'+AORD.length+'</span><span class="pips" aria-hidden="true">'+pips(ORDER)+'<span class="pipgap"></span>'+pips(WORD)+'<span class="pipgap"></span>'+pips(AORD)+'</span>';
}
function tabBtn(id,label,code,active){var n=BY[id];return '<button type="button" class="tab" role="tab" data-go="'+id+'" aria-selected="'+(active===id)+'"><span class="n">'+code+'</span>'+label+(n&&n.adv?'<span class="st" aria-label="主攻">★</span>':'')+(isDone(id)?'<span class="ok" aria-label="已攻克">✓</span>':'')+'</button>';}
var TABN={m1:"全局",m2:"数据",m3:"架构",m4:"预训练",m5:"中期训练",m6:"SFT 与偏好",m7:"RL 算法",m8:"Reward 与环境",m9:"蒸馏",m10:"评测",i1:"GPU 与性能",i2:"分布式训练",i3:"推理与服务",i4:"RL 系统",i5:"环境与沙箱",i6:"集群与实验",w1:"五条路线",w2:"架构与预训练",w3:"后训练",w4:"天气与概率",w5:"航空数据",w6:"航空项目",a1:"谱系与选择",a2:"偏好优化",a3:"策略梯度",a4:"蒸馏与自训练",a5:"Reward 模型"};
function renderTabs(active){
  $("#maptab").setAttribute("aria-selected",String(active==="map"));
  var H={m:"",i:"",w:"",a:""};
  NODES.forEach(function(n){if(H[n.track]!==undefined){H[n.track]+=tabBtn(n.id,TABN[n.id]||n.short,n.code,active);}});
  $("#tabs-m").innerHTML=H.m;$("#tabs-i").innerHTML=H.i;$("#tabs-w").innerHTML=H.w;$("#tabs-a").innerHTML=H.a;
  [$("#tabs-m"),$("#tabs-i"),$("#tabs-w"),$("#tabs-a")].forEach(function(t){var a=$('.tab[aria-selected="true"]',t);if(a){try{t.scrollTo({left:a.offsetLeft-t.clientWidth/2+a.clientWidth/2,behavior:RM?"auto":"smooth"});}catch(e){}}});
}
$("#guide .tabsbar").addEventListener("click",function(e){var b=e.target.closest(".tab");if(!b){return;}var h="#"+b.getAttribute("data-go");if(location.hash===h){route();}else{location.hash=h;}});

/* ---------- step view ---------- */
var stopDiagram=null;
function li(arr){return arr.map(function(x){return "<li>"+x+"</li>";}).join("");}
function multi(list){return function(host){
  var stop=null;
  host.innerHTML='<div class="seg subtabs" role="group" aria-label="切换示意图">'+list.map(function(x,k){return '<button type="button" data-v="'+k+'" aria-pressed="'+(k===0)+'">'+x[0]+'</button>';}).join("")+'</div><div class="d-body"></div>';
  var body=host.lastChild;
  function go(k){if(stop){stop();stop=null;}var nb=document.createElement("div");nb.className="d-body";host.replaceChild(nb,body);body=nb;stop=D[list[k][1]](body)||null;}
  onSeg(host.firstChild,function(v){go(parseInt(v,10));});
  go(0);
  return function(){if(stop){stop();}};
};}
function showStep(id){
  if(stopDiagram){stopDiagram();stopDiagram=null;}
  var s=BY[id],v=$("#view-step"),done=isDone(id),LIST={w:WORD,f:FORD,a:AORD}[s.track]||ORDER,k=LIST.indexOf(id);
  $("#view-map").hidden=true;v.hidden=false;
  var pv=k>0?BY[LIST[k-1]]:null,nx=k<LIST.length-1?BY[LIST[k+1]]:null;
  var prev=pv?'<a class="gbtn" href="#'+pv.id+'">← '+pv.code+' '+pv.short+'</a>':'<a class="gbtn" href="#map">← 地图</a>';
  var next=nx?'<a class="gbtn" href="#'+nx.id+'">'+nx.code+' '+nx.short+' →</a>':'<a class="gbtn" href="#map">回到地图 →</a>';
  var trk={m:"模型线",i:"Infra 线",w:"World model 线",a:"算法图鉴"}[s.track];
  v.innerHTML=
    '<div class="step-head">'+
      '<div class="eyebrow"><span class="game">'+s.code+'</span><span>'+(s.track==="m"?trk+' · '+s.region:trk)+'</span><span class="depth">深度：'+s.depth+'</span>'+(s.adv?'<span class="star">★ 主攻</span>':'')+'</div>'+
      '<h2>'+s.title+'</h2><p class="goal">'+s.goal+'</p>'+
      '<div class="chips"><span class="chip boss"><span class="game">BOSS</span>'+s.boss+'</span><span class="chip loot"><span class="game">LOOT</span>'+s.loot+'</span>'+(s.adv?'<span class="chip adv">'+s.adv.replace("★ ","")+'</span>':'')+'</div>'+
    '</div>'+
    '<figure class="diagram"><div class="d-body" id="d-body"></div><figcaption>'+s.cap+'</figcaption></figure>'+
    '<div class="folds">'+
      '<details><summary>怎么找信息</summary><ul>'+li(s.find)+'</ul></details>'+
      '<details><summary>具体例子：动手做什么</summary><ul>'+li(s.ex)+'</ul></details>'+
      '<details><summary>自测：能答上来吗</summary><ol>'+li(s.quiz)+'</ol></details>'+
      '<details><summary>来源</summary><ul>'+s.src.map(function(x){return "<li>"+A(x[0],x[1])+"</li>";}).join("")+'</ul></details>'+
    '</div>'+
    '<div class="step-foot">'+prev+'<button type="button" class="gbtn done-btn" id="done-btn" aria-pressed="'+done+'">'+(done?"已攻克 ✓":"标记为已攻克")+'</button>'+next+'</div>';
  $("#done-btn").addEventListener("click",function(){
    if(isDone(id)){state.done=state.done.filter(function(x){return x!==id;});}else{state.done.push(id);}
    save();var d=isDone(id);this.setAttribute("aria-pressed",String(d));this.textContent=d?"已攻克 ✓":"标记为已攻克";
    renderTabs(id);renderMeter();
  });
  try{var fn=Array.isArray(s.d)?multi(s.d):D[s.d];stopDiagram=fn($("#d-body"))||null;}
  catch(err){$("#d-body").innerHTML='<p class="readout">示意图加载失败。</p>';if(window.console){console.error(err);}}
  renderTabs(id);
}
function showMap(){
  if(stopDiagram){stopDiagram();stopDiagram=null;}
  $("#view-step").hidden=true;$("#view-step").innerHTML="";$("#view-map").hidden=false;
  renderMap();renderTabs("map");
}
function route(initial){
  var h=location.hash.replace(/^#/,"");
  /* Other hashes (#contact opens the site's message panel) leave the guide alone. */
  if(BY[h]){showStep(h);}else if(h==="map"||h===""||initial===true){showMap();}else{return;}
  if(initial===true&&!BY[h]){return;}
  var top=$("#guide").getBoundingClientRect().top+window.pageYOffset-mastheadH()-8;
  try{window.scrollTo({top:Math.max(0,top),behavior:"auto"});}catch(e){window.scrollTo(0,Math.max(0,top));}
}
function mastheadH(){var m=document.querySelector(".masthead");return m?m.offsetHeight:0;}

/* ---------- diagrams ---------- */
var D={};

D.lifecycle=function(host){
  var c=clock(),i=0,auto=!RM;
  var PH={pre:["预训练","var(--k-pref)"],mid:["中期训练","var(--k-dist)"],post:["后训练","var(--k-rl)"],ev:["评测","var(--k-sft)"],serve:["部署","var(--k-out)"]};
  var ST=[
    {n:"数据",k:"pre",i:"Common Crawl 网页、代码、书籍、论文",o:"清洗、去重后的训练语料",s:"数万亿 token（FineWeb：15T）",r:"质量、重复、评测集污染",f:"数据流水线（I6）",g:"m2"},
    {n:"Tokenizer",k:"pre",i:"文本",o:"token id 序列",s:"词表一般在 10 万量级（Llama 3：128K）",r:"多语言和代码的压缩率",f:"—",g:"m3"},
    {n:"预训练",k:"pre",i:"token 和模型架构",o:"base model",s:"Llama 3：15T token；Qwen3：36T token",r:"loss spike、吞吐下降、硬件故障",f:"GPU、分布式、集群（I1、I2、I6）",g:"m4"},
    {n:"Mid-training",k:"mid",i:"base 和高质量数据",o:"推理更强、上下文更长的 base",s:"学习率衰减阶段；上下文扩展到 128k",r:"评测污染、遗忘",f:"分布式（I2）",g:"m5"},
    {n:"SFT",k:"post",i:"指令和对话数据",o:"会对话、守格式的模型",s:"几十万到几百万条样本",r:"chat template、过拟合",f:"分布式（I2）",g:"m6"},
    {n:"偏好 / RL",k:"post",i:"偏好数据、可验证任务、环境",o:"推理更强、更有用的模型",s:"rollout 生成往往占掉大部分时间",r:"reward hacking、训练崩溃",f:"推理引擎、RL 系统、沙箱（I3、I4、I5）",g:"m7"},
    {n:"蒸馏",k:"post",i:"大模型或专科教师",o:"更小或更全面的学生模型",s:"离线或在线",r:"分布不一致、遗忘",f:"推理引擎（I3）",g:"m9"},
    {n:"评测",k:"ev",i:"每一阶段的 checkpoint",o:"决策：继续、回滚还是发布",s:"贯穿全程",r:"噪声、污染、刷榜",f:"评测流水线（I6）",g:"m10"},
    {n:"部署",k:"serve",i:"最终模型",o:"线上服务",s:"受 KV cache、吞吐、延迟约束",r:"成本、延迟、质量回退",f:"推理与服务（I3）",g:"i3"}
  ];
  host.innerHTML='<div class="chain">'+ST.map(function(s,k){return (k?'<span class="carr" aria-hidden="true">→</span>':'')+'<button type="button" class="cnode" data-k="'+k+'" style="--c:'+PH[s.k][1]+'">'+s.n+'</button>';}).join("")+'</div>'+
    '<div class="lcard" aria-live="polite"></div><div class="keys">'+Object.keys(PH).map(function(k){return '<span><i style="background:'+PH[k][1]+'"></i>'+PH[k][0]+'</span>';}).join("")+'</div>';
  var nodes=$$(".cnode",host),card=$(".lcard",host);
  function show(k){
    i=k;nodes.forEach(function(n,j){n.classList.toggle("on",j===k);n.classList.toggle("past",j<k);});
    var s=ST[k];
    card.innerHTML='<div class="lc-h"><b>'+s.n+'</b><span style="color:'+PH[s.k][1]+'">'+PH[s.k][0]+'</span></div><dl class="lc-dl"><dt>输入</dt><dd>'+s.i+'</dd><dt>输出</dt><dd>'+s.o+'</dd><dt>规模</dt><dd>'+s.s+'</dd><dt>主要风险</dt><dd>'+s.r+'</dd><dt>依赖的 infra</dt><dd>'+s.f+'</dd></dl><a class="gbtn" href="#'+s.g+'">进入这一关 →</a>';
  }
  host.addEventListener("click",function(e){var b=e.target.closest(".cnode");if(!b){return;}auto=false;show(parseInt(b.getAttribute("data-k"),10));});
  show(0);
  if(!RM){c.int(2800,function(){if(auto){show((i+1)%ST.length);}});}
  return function(){c.clear();};
};

D.funnel=function(host){
  var c=clock(),i=0,auto=!RM;
  var F=[["原始网页（WARC）",100,"Common Crawl 的原始抓取，含 HTML、导航栏、广告和大量模板文字。"],
    ["正文抽取",62,"从 HTML 抽出正文。FineWeb 用 trafilatura 从 WARC 抽取，比直接用现成的 WET 文本效果好。"],
    ["语言识别",38,"按语言分类，只留目标语言（例如英文）。"],
    ["规则过滤",24,"去掉过短、重复行过多、符号比例异常的文档（Gopher、C4 等规则）。"],
    ["去重",14,"MinHash 模糊去重。FineWeb 发现跨全部快照的全局去重反而变差，最终改为每个快照单独去重。"],
    ["质量分类器",7,"用 fastText 或小模型打分，只留高分文档（FineWeb-Edu、DCLM）。DCLM 发现分类器的细节能让 7B 模型的 MMLU 在 35% 到 44% 之间变化。"],
    ["配比",7,"网页、代码、数学、多语言按比例混合，比例靠小模型消融决定。"]];
  var MIX=[["网页",64,"var(--k-pref)"],["代码",16,"var(--k-rl)"],["数学",10,"var(--k-dist)"],["多语言",10,"var(--k-sft)"]];
  host.innerHTML='<div class="funnel">'+F.map(function(f,k){return '<button type="button" class="fstep" data-k="'+k+'"><span class="fname">'+f[0]+'</span><span class="ftrack"><span class="fbar" style="--w:'+f[1]+'%"></span></span><span class="fpct">'+f[1]+'%</span></button>';}).join("")+'</div>'+
    '<p class="readout" aria-live="polite"></p>'+
    '<div><div class="mini">最后一步：按比例混合（示意）</div><div class="bpp">'+MIX.map(function(m){return '<span style="flex:0 0 '+m[1]+'%;background:'+m[2]+'">'+m[1]+'%</span>';}).join("")+'</div><div class="keys" style="margin-top:6px">'+MIX.map(function(m){return '<span><i style="background:'+m[2]+'"></i>'+m[0]+'</span>';}).join("")+'</div></div>';
  var st=$$(".fstep",host),rd=$(".readout",host);
  function show(k){i=k;st.forEach(function(s,j){s.classList.toggle("on",j===k);s.classList.toggle("shown",j<=k);});rd.innerHTML='<b>'+F[k][0]+'</b>：'+F[k][2];}
  host.addEventListener("click",function(e){var b=e.target.closest(".fstep");if(!b){return;}auto=false;show(parseInt(b.getAttribute("data-k"),10));});
  if(RM){show(F.length-1);}else{show(0);c.int(2600,function(){if(auto){show((i+1)%F.length);}});}
  return function(){c.clear();};
};

D.arch=function(host){
  var c=clock(),i=0,auto=!RM;
  var R=[["归一化","LayerNorm","RMSNorm","计算更省，效果相当；现代模型基本都用 pre-norm。"],
    ["位置编码","学习的绝对位置","RoPE","编码相对位置，长上下文扩展（YaRN 等）都建立在它之上。"],
    ["注意力头","多头注意力 MHA","GQA 或 MLA","多个 query 头共享一组 K/V（GQA），或把 K/V 压到低维（MLA，DeepSeek）：KV cache 小得多，推理更便宜。"],
    ["注意力稳定性","无","QK-Norm 或 QK-Clip","防止注意力 logit 爆炸导致 loss spike。Marin 32B 加 QK-Norm 后 spike 消失；Kimi K2 用 MuonClip。"],
    ["前馈层","GELU MLP","SwiGLU","门控激活，同样参数量下效果更好。"],
    ["容量","稠密","MoE","总参数很大，每个 token 只激活少数专家：用同样的计算买更多容量，代价是通信和负载均衡。"],
    ["长序列","每层都是全注意力","混合层","部分层换成滑动窗口、线性注意力或 Mamba，降低长序列成本（Gemma 3、Qwen3-Next、Nemotron 3）。"]];
  host.innerHTML='<div class="archgrid"><span class="hd">组件</span><span class="hd">GPT-2（2019）</span><span></span><span class="hd">现代开源模型（2025–26）</span>'+R.map(function(r,k){return '<span class="ac lab2" data-k="'+k+'">'+r[0]+'</span><span class="ac old" data-k="'+k+'">'+r[1]+'</span><span class="aarr" data-k="'+k+'" aria-hidden="true">→</span><span class="ac new" data-k="'+k+'">'+r[2]+'</span>';}).join("")+'</div><p class="readout" aria-live="polite"></p>';
  var cells=$$("[data-k]",host),rd=$(".readout",host);
  function show(k){i=k;cells.forEach(function(e){e.classList.toggle("on",parseInt(e.getAttribute("data-k"),10)===k);});rd.innerHTML="<b>"+R[k][0]+"</b>："+R[k][3];}
  host.addEventListener("click",function(e){var b=e.target.closest("[data-k]");if(!b){return;}auto=false;show(parseInt(b.getAttribute("data-k"),10));});
  show(0);if(!RM){c.int(2600,function(){if(auto){show((i+1)%R.length);}});}
  return function(){c.clear();};
};

D.moe=function(host){
  var c=clock(),bal=true,E=8,TK=6,hist=[];
  host.innerHTML='<div class="ctl">'+segBtns("moe-s","负载均衡",[["1","有负载均衡"],["0","没有负载均衡"]],"1")+'</div><div class="chart"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=270,svg=mkSvg($(".chart",host),W,H,"MoE 路由示意：每个 token 选 2 个专家");
  var tx=46,rx=176,ex=320,tokY=[],expY=[],k;
  for(k=0;k<TK;k++){tokY.push(48+k*36);}for(k=0;k<E;k++){expY.push(24+k*30);}
  var routes=S("g",{},svg);
  S("rect",{x:rx-34,y:104,width:68,height:60,rx:10,"class":"router"},svg);txt(svg,rx,139,"路由器","lbl","middle");
  tokY.forEach(function(y,j){S("circle",{cx:tx,cy:y,r:12,"class":"tokc"},svg);txt(svg,tx,y+4,"t"+(j+1),"tokt","middle");});
  var boxes=[],bars=[];
  expY.forEach(function(y,j){boxes.push(S("rect",{x:ex,y:y-11,width:72,height:22,rx:6,"class":"exp"},svg));txt(svg,ex+36,y+4,"专家 "+(j+1),"axt","middle");bars.push(S("rect",{x:ex+80,y:y-6,width:0,height:12,rx:3,"class":"loadbar"},svg));});
  txt(svg,ex+80,12,"最近 5 批的负载","axt");
  function pick(){
    if(!bal&&Math.random()<0.85){return [0,1];}
    var a=Math.floor(Math.random()*E),b=Math.floor(Math.random()*(E-1));if(b>=a){b++;}return [a,b];
  }
  function batch(){
    while(routes.firstChild){routes.removeChild(routes.firstChild);}
    var cnt=[];for(var j=0;j<E;j++){cnt.push(0);}
    tokY.forEach(function(y){pick().forEach(function(e){cnt[e]++;var ey=expY[e];S("path",{d:"M"+(tx+12)+" "+y+" C"+(rx-70)+" "+y+" "+(rx-60)+" 134 "+(rx-34)+" 134 M"+(rx+34)+" 134 C"+(rx+80)+" 134 "+(ex-50)+" "+ey+" "+ex+" "+ey,"class":"route-l"},routes);});});
    hist.push(cnt);if(hist.length>5){hist.shift();}
    var sum=[];for(var e2=0;e2<E;e2++){var s=0;hist.forEach(function(h){s+=h[e2];});sum.push(s);}
    var mean=hist.length*TK*2/E;
    sum.forEach(function(s,j){var hot=s>2*mean;bars[j].setAttribute("width",Math.min(80,s*80/30));bars[j].setAttribute("class","loadbar"+(hot?" hot":""));boxes[j].setAttribute("class","exp"+(hot?" hot":""));});
    $(".readout",host).textContent=bal?"每个 token 只激活 2 个专家，负载大致均匀。DeepSeek-V3 用不加辅助 loss 的偏置调整来保持均衡。":"没有均衡约束时，路由器很快偏向少数专家：它们过载，其余专家几乎得不到训练，参数白白浪费。";
  }
  onSeg($("#moe-s",host),function(v){bal=v==="1";hist=[];batch();});
  batch();if(!RM){c.int(1500,batch);}
  return function(){c.clear();};
};

D.chin=function(host){
  var lc=23;
  host.innerHTML='<div class="ctl"><label for="ch-c">训练算力 C <b id="ch-cv"></b></label><input id="ch-c" type="range" min="20" max="26" step="0.1" value="23"></div><div class="chart"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=290,L=60,R=16,T=20,B=44;
  function X(v){return L+(v-20)/6*(W-L-R);}function Y(v){return T+(1-(v-8)/4)*(H-T-B);}
  var svg=mkSvg($(".chart",host),W,H,"Chinchilla 最优参数量随算力变化，以及几个真实模型的位置");
  var YL=["1 亿","10 亿","100 亿","1000 亿","1 万亿"];
  [8,9,10,11,12].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-6,Y(v)+4,YL[v-8],"axt","end");});
  [20,22,24,26].forEach(function(v){txt(svg,X(v),H-B+18,"10"+sup(v),"axt","middle");});
  txt(svg,L+(W-L-R)/2,H-8,"训练算力 C（FLOPs，对数轴）","axt","middle");txt(svg,L,T-8,"参数量 N（对数轴）","axt");
  var off=Math.log10(120);
  S("path",{d:"M"+X(20)+" "+Y(0.5*(20-off))+" L"+X(26)+" "+Y(0.5*(26-off)),"class":"l1"},svg);
  txt(svg,X(20.4),Y(0.5*(20.4-off))-12,"Chinchilla 最优（D ≈ 20N）","lbl acc");
  var PTS=[["Chinchilla 70B",5.88e23,70e9,"end",-10,-10],["Llama 3 8B",7.2e23,8e9,"start",10,4],["Llama 3 70B",6.3e24,70e9,"start",10,16],["Llama 3 405B",3.8e25,405e9,"end",-10,-10]];
  PTS.forEach(function(p){var x=X(Math.log10(p[1])),y=Y(Math.log10(p[2]));S("circle",{cx:x,cy:y,r:5,"class":"mk2"},svg);txt(svg,x+p[4],y+p[5],p[0],"lbl",p[3]);});
  var mk=S("circle",{cx:0,cy:0,r:7,"class":"mk"},svg);
  var sl=$("#ch-c",host);
  function upd(){
    var C=Math.pow(10,lc),N=Math.sqrt(C/120),Dt=20*N,h=C/(989e12*0.4)/3600;
    mk.setAttribute("cx",X(lc));mk.setAttribute("cy",Y(Math.log10(N)));
    $("#ch-cv",host).textContent=sci(C)+" FLOPs";
    $(".readout",host).innerHTML="按 C ≈ 6ND、D ≈ 20N：最优约 <b>"+fmtN(N)+"</b> 参数、<b>"+fmtN(Dt)+"</b> token，约 <b>"+Math.round(h).toLocaleString("en-US")+"</b> H100·小时（40% 利用率）。<br>对比：Llama 3 8B 用了约 7.2×10²³ FLOPs，同样的算力按 Chinchilla 应训约 775 亿参数；它只用 80 亿参数、每个参数训了约 1,875 个 token，因为小模型的推理便宜得多。405B 的落点则接近最优线。";
  }
  sl.addEventListener("input",function(){lc=parseFloat(sl.value);upd();});
  upd();
};

D.lr=function(host){
  var c=clock(),br=false;
  host.innerHTML='<div class="ctl">'+segBtns("lr-b","衰减分支",[["0","不分叉"],["1","从 WSD 的 50% 处拉一条衰减分支"]],"0")+'<button type="button" class="gbtn" data-act="replay">重播</button></div><div class="chart"></div><p class="readout"></p>';
  var W=480,H=320,L=48,R=16;
  function X(t){return L+t*(W-L-R);}
  function Y1(v){return 24+(1-v)*96;}function Y2(v){var y=160+(1-(v-2.2)/1.0)*120;return Math.max(160,Math.min(280,y));}
  function cosL(t){var w=0.02;return t<w?t/w:0.5*(1+Math.cos(Math.PI*(t-w)/(1-w)));}
  function wsd(t){var w=0.02;return t<w?t/w:(t<0.85?1:Math.max(0,1-(t-0.85)/0.15));}
  function brn(t){var w=0.02;return t<w?t/w:(t<0.5?1:Math.max(0,1-(t-0.5)/0.08));}
  function loss(f){return function(t){return 2.2+1.6/(1+25*t)+0.35*f(t);};}
  var holder=$(".chart",host);
  function draw(){
    holder.innerHTML="";
    var svg=mkSvg(holder,W,H,"示意：cosine 和 WSD 两种学习率调度及对应的 loss");
    txt(svg,L,16,"学习率","axt");txt(svg,L,152,"训练 loss（示意）","axt");
    ln(svg,L,Y1(0),W-R,Y1(0),"grid");ln(svg,L,280,W-R,280,"grid");
    txt(svg,L+(W-L-R)/2,H-12,"训练进度 →","axt","middle");
    var ps=[];
    ps.push(S("path",{d:pathOf(cosL,0,1,200,X,Y1),"class":"l5 dash"},svg));
    ps.push(S("path",{d:pathOf(wsd,0,1,200,X,Y1),"class":"l1"},svg));
    ps.push(S("path",{d:pathOf(loss(cosL),0.01,1,200,X,Y2),"class":"l5 dash"},svg));
    ps.push(S("path",{d:pathOf(loss(wsd),0.01,1,200,X,Y2),"class":"l1"},svg));
    if(br){ps.push(S("path",{d:pathOf(brn,0.45,0.58,40,X,Y1),"class":"l2"},svg));ps.push(S("path",{d:pathOf(loss(brn),0.45,0.58,40,X,Y2),"class":"l2"},svg));txt(svg,X(0.6),Y2(loss(brn)(0.58))+4,"分支：58% 处就得到可用模型","lbl amb");}
    txt(svg,X(0.62),Y1(cosL(0.62))-8,"cosine","lbl mut");txt(svg,X(0.3),Y1(1)-8,"WSD：预热 → 稳定 → 衰减","lbl acc");
    txt(svg,X(0.98),Y2(loss(wsd)(0.98))-10,"最终相近","lbl mut","end");
    drawIn(ps,c);
  }
  $(".readout",host).textContent="WSD 在稳定段 loss 下降得慢，进入衰减后迅速下降，最终和 cosine 相近。它的好处是不用预先定总步数：可以从稳定段任意 checkpoint 拉出一条短衰减，得到可用的中间模型；衰减阶段还可以换成高质量数据，这就是 M5 的退火。";
  onSeg($("#lr-b",host),function(v){br=v==="1";c.clear();draw();});
  $('[data-act="replay"]',host).addEventListener("click",function(){c.clear();draw();});
  draw();
  return function(){c.clear();};
};

D.midtrain=function(host){
  var c=clock(),t=RM?0.96:0;
  var CAT=[["网页","var(--k-pref)"],["代码","var(--k-rl)"],["数学","var(--k-dist)"],["推理 / 指令风格","var(--k-sft)"],["多语言","var(--k-out)"]];
  var PH=[[0,0.75,"阶段 1：预训练主体",[75,12,4,0,9]],[0.75,0.92,"阶段 2：提高代码和数学的比例",[58,16,12,6,8]],[0.92,1,"阶段 3：学习率衰减 + 高质量数据（退火）",[38,20,20,16,6]]];
  host.innerHTML='<div class="chart"></div><p class="readout" aria-live="polite"></p><div class="keys">'+CAT.map(function(k){return '<span><i style="background:'+k[1]+'"></i>'+k[0]+'</span>';}).join("")+'<span><i style="background:none;border:1.5px dashed var(--ink)"></i>学习率</span></div>';
  var W=480,H=250,L=40,R=16,T=16,B=48;
  function X(v){return L+v*(W-L-R);}function Y(v){return T+(1-v/100)*(H-T-B);}
  var svg=mkSvg($(".chart",host),W,H,"示意：训练过程中数据配比和学习率的变化");
  PH.forEach(function(p){var acc=0;p[3].forEach(function(v,j){if(v<=0){return;}S("rect",{x:X(p[0]),y:Y(acc+v),width:X(p[1])-X(p[0]),height:Y(acc)-Y(acc+v),style:"fill:"+CAT[j][1],opacity:"0.85"},svg);acc+=v;});});
  [0.75,0.92].forEach(function(b){ln(svg,X(b),T,X(b),H-B,"vline");});
  function lrf(x){return x<0.02?x/0.02*100:(x<0.92?100:100*(1-(x-0.92)/0.08));}
  S("path",{d:pathOf(lrf,0,1,200,X,Y),"class":"l5 dash",style:"stroke:var(--ink);stroke-width:2"},svg);
  txt(svg,X(0.37),H-B+18,"阶段 1","axt","middle");txt(svg,X(0.835),H-B+18,"阶段 2","axt","middle");txt(svg,X(0.96),H-B+18,"3","axt","middle");
  txt(svg,L+(W-L-R)/2,H-10,"训练进度 →（之后再做长上下文扩展，SmolLM3 从 4k 扩到 128k）","axt","middle");
  [0,50,100].forEach(function(v){txt(svg,L-6,Y(v)+4,v+"%","axt","end");});
  var cur=ln(svg,X(t),T,X(t),H-B,"cursor");
  function upd(){
    cur.setAttribute("x1",X(t));cur.setAttribute("x2",X(t));
    var p=PH[0];PH.forEach(function(q){if(t>=q[0]){p=q;}});
    $(".readout",host).innerHTML="<b>"+p[2]+"</b>："+p[3].map(function(v,j){return v?CAT[j][0]+" "+v+"%":"";}).filter(Boolean).join("，")+"。"+(p===PH[2]?"学习率衰减时换入最高质量的数据，收益最大。":"");
  }
  upd();
  if(!RM){var hold=0;c.int(60,function(){if(t>=1){hold++;if(hold>40){t=0;hold=0;}}else{t=Math.min(1,t+0.006);}upd();});}
  return function(){c.clear();};
};

D.recipes=function(host){
  var c=clock(),i=0,playing=!RM;
  var E=[
    {y:"2022",n:"InstructGPT",s:[["SFT","sft"],["奖励模型","pref"],["PPO","rl"]],t:"经典三步：SFT → 奖励模型 → PPO。"},
    {y:"2023",n:"Llama 2",s:[["SFT","sft"],["两个奖励模型（有用 / 安全）","pref"],["拒绝采样","sft"],["PPO","rl"],["多轮迭代","loop"]],t:"多轮拒绝采样加 PPO，有用性和安全各用一个奖励模型。"},
    {y:"2024",n:"Llama 3",s:[["奖励模型","pref"],["拒绝采样 → SFT","sft"],["DPO","pref"],["多轮迭代","loop"]],t:"多轮奖励模型过滤、SFT 和 DPO，不用在线 RL。"},
    {y:"2024",n:"Tülu 3",s:[["SFT","sft"],["DPO","pref"],["RLVR","rl"]],t:"简化成 SFT → DPO → 可验证奖励的 RL。RLVR 这个词就出自这篇。"},
    {y:"2025",n:"DeepSeek-R1",s:[["冷启动 SFT","sft"],["推理 RL","rl"],["拒绝采样 SFT","sft"],["全场景 RL","rl"]],t:"大规模 RL 成为核心，SFT 只负责冷启动和整理格式。"},
    {y:"2025",n:"Olmo 3",s:[["SFT","sft"],["DPO","pref"],["RLVR","rl"]],t:"Tülu 3 配方的推理版，数据、代码和中间 checkpoint 全部公开。"},
    {y:"2026",n:"MOPD",s:[["数学教师|代码教师|Agent 教师","stack"],["在线蒸馏（reverse-KL）","dist"],["一个学生模型","out"]],t:"先分别训出各领域的专科模型，再在学生自己的 rollout 上逐 token 蒸馏回一个模型。MiMo-V2-Flash 首先提出，DeepSeek V4 和 Nemotron 3 Ultra 扩展到十几个教师；还不是所有 lab 都这么做。"}
  ];
  var KEYS='<span><i style="background:var(--k-sft)"></i>SFT 类</span><span><i style="background:var(--k-pref)"></i>偏好 / 奖励模型</span><span><i style="background:var(--k-rl)"></i>在线 RL</span><span><i style="background:var(--k-dist)"></i>蒸馏</span>';
  host.innerHTML='<div class="eras" role="group" aria-label="选择年代">'+E.map(function(e,k){return '<button type="button" class="era" data-i="'+k+'" aria-pressed="false"><span class="y">'+e.y+'</span><span class="nm">'+e.n+'</span></button>';}).join("")+'</div>'+
    '<div class="pipe"></div><p class="readout" aria-live="polite"></p>'+
    '<div class="ctl spread"><div class="keys">'+KEYS+'</div><button type="button" class="gbtn" data-act="play"></button></div>';
  var pipe=$(".pipe",host),note=$(".readout",host),btn=$('[data-act="play"]',host);
  function show(k){
    i=k;
    $$(".era",host).forEach(function(b){b.setAttribute("aria-pressed",String(parseInt(b.getAttribute("data-i"),10)===k));});
    var h="",n=0;
    E[k].s.forEach(function(st,j){
      if(j>0){h+='<span class="parr" style="--i:'+n+'" aria-hidden="true">→</span>';n++;}
      if(st[1]==="stack"){h+='<span class="stack3">'+st[0].split("|").map(function(x){return '<span class="stage dist" style="--i:'+n+'">'+x+'</span>';}).join("")+'</span>';}
      else{h+='<span class="stage '+st[1]+'" style="--i:'+n+'">'+st[0]+'</span>';}
      n++;
    });
    pipe.innerHTML=h;note.textContent=E[k].t;
    var eb=$('.era[data-i="'+k+'"]',host),bar=$(".eras",host);
    if(eb&&bar){try{bar.scrollTo({left:eb.offsetLeft-bar.clientWidth/2+eb.clientWidth/2,behavior:"smooth"});}catch(e){}}
  }
  function setPlay(p){playing=p;btn.textContent=p?"暂停":"自动播放";c.clear();if(p){c.int(3800,function(){show((i+1)%E.length);});}}
  host.addEventListener("click",function(ev){var b=ev.target.closest(".era");if(b){setPlay(false);show(parseInt(b.getAttribute("data-i"),10));}});
  btn.addEventListener("click",function(){setPlay(!playing);});
  show(0);setPlay(playing);
  return function(){c.clear();};
};

D.passk=function(host){
  var W=480,H=290,L=48,R=20,T=24,B=46;
  function X(x){return L+x/8*(W-L-R);}function Y(y){return T+(1-y)*(H-T-B);}
  function base(x){return 0.30+0.58*(1-Math.exp(-x/3.2));}function rl(x){return 0.52+0.22*(1-Math.exp(-x/2.2));}
  host.innerHTML='<div class="chart"></div>'+
    '<div class="famlist">'+
      '<div class="famrow"><span class="fm">Qwen2.5-Math</span><span class="fr">用随机或错误的 reward 做 RLVR</span><span class="farr2" aria-hidden="true"></span><span class="fo up">MATH 分数明显上升</span></div>'+
      '<div class="famrow"><span class="fm">Llama 3 / OLMo 2</span><span class="fr">同样的 reward</span><span class="farr2" aria-hidden="true"></span><span class="fo flat">基本没有提升</span></div>'+
    '</div><div class="ctl"><button type="button" class="gbtn" data-act="replay">重播</button></div>';
  var svg=mkSvg($(".chart",host),W,H,"示意图：RL 前后的 pass@k 曲线，RL 在小 k 时更高，大 k 时 base 反超");
  [0,0.25,0.5,0.75,1].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-8,Y(v)+4,Math.round(v*100)+"%","axt","end");});
  [0,2,4,6,8].forEach(function(x){txt(svg,X(x),H-B+18,String(Math.pow(2,x)),"axt","middle");});
  txt(svg,L+(W-L-R)/2,H-8,"k：每题采样次数（对数轴）","axt","middle");txt(svg,L,T-10,"pass@k","axt");
  var pb=S("path",{d:pathOf(base,0,8,80,X,Y),"class":"ln-base"},svg),pr=S("path",{d:pathOf(rl,0,8,80,X,Y),"class":"ln-rl"},svg);
  var xc=0;for(var i=0;i<=800;i++){var x=i/100;if(base(x)>=rl(x)){xc=x;break;}}
  var cross=S("g",{"class":"cross"},svg);
  S("circle",{cx:X(xc),cy:Y(base(xc)),r:5,"class":"crossdot"},cross);
  txt(cross,X(xc)+10,Y(base(xc))+24,"k≈"+Math.round(Math.pow(2,xc))+" 之后 base 反超","lbl bad");
  txt(svg,X(0)+8,Y(rl(0))-12,"RL 之后：pass@1 更高","lbl acc");
  txt(svg,X(8)-2,Y(base(8))-12,"Base：多采样能覆盖更多题","lbl mut","end");
  var c=clock();
  function play(){if(RM){return;}cross.style.opacity="0";c.clear();drawIn([pb,pr],c,function(){cross.style.opacity="1";});}
  $('[data-act="replay"]',host).addEventListener("click",play);
  play();
  return function(){c.clear();};
};

D.chat=function(host){
  var c=clock();
  var T=[["<|im_start|>","sys","h"],["system","sys","h"],["你是一个助手","sys","c"],["<|im_end|>","sys","e"],["<|im_start|>","user","h"],["user","user","h"],["7×8 等于几？","user","c"],["<|im_end|>","user","e"],["<|im_start|>","asst","h"],["assistant","asst","h"],["7×8","asst","c"],["=","asst","c"],["56","asst","c"],["<|im_end|>","asst","eos"]];
  var M={
    ok:{name:"正确",loss:function(t){return t[1]==="asst"&&(t[2]==="c"||t[2]==="eos");},out:[["7×8=56",""],["<|im_end|>","okc"]],v:"✓ 只对 assistant 的回答和结束符算 loss：模型学会了在哪里停。"},
    nomask:{name:"忘了 mask",loss:function(){return true;},out:[["7×8=56<|im_end|>",""],["<|im_start|>user 那 8×9 呢？<|im_end|><|im_start|>assistant 72…","bad"]],v:"✗ 系统提示和用户的话也算进了 loss：模型学会了替用户说话，开始自问自答。"},
    noeos:{name:"丢了 EOS",loss:function(t){return t[1]==="asst"&&t[2]==="c";},out:[["7×8=56",""],["。另外 7×9=63，7×10=70，7×11=77，7×12=…","bad"]],v:"✗ 结束符没参与训练：模型不知道何时停，一直写到长度上限。训练 loss 看起来完全正常。"}
  };
  var order=["ok","nomask","noeos"],mode="ok",auto=!RM;
  host.innerHTML='<div class="ctl spread"><div class="seg" role="group" aria-label="训练设置">'+order.map(function(k){return '<button type="button" data-k="'+k+'" aria-pressed="'+(k===mode)+'">'+M[k].name+'</button>';}).join("")+'</div><span class="mini ch-count" style="margin:0"></span></div>'+
    '<div><div class="mini">训练样本（ChatML 格式），蓝色是参与 loss 的 token</div><div class="toks">'+T.map(function(t){return '<span class="tk r-'+t[1]+'">'+esc(t[0])+'</span>';}).join("")+'</div></div>'+
    '<div><div class="mini">推理时，模型对同一个问题的输出</div><div class="gen" aria-live="polite"></div></div>'+
    '<p class="readout ch-v"></p>'+
    '<div class="keys"><span><i style="background:var(--k-out)"></i>system</span><span><i style="background:var(--k-pref)"></i>user</span><span><i style="background:var(--k-rl)"></i>assistant</span></div>';
  var tks=$$(".tk",host),gen=$(".gen",host),cnt=$(".ch-count",host),vv=$(".ch-v",host),seg=$(".seg",host);
  function run(){
    c.clear();var m=M[mode],n=0,i=0;
    tks.forEach(function(e){e.classList.remove("loss","scan");});gen.innerHTML="";vv.textContent="";
    function finish(){
      var tot=T.filter(m.loss).length;cnt.textContent="参与 loss："+tot+" / "+T.length+" 个 token";
      if(RM){gen.innerHTML=m.out.map(function(s){return '<span class="'+s[1]+'">'+esc(s[0])+'</span>';}).join("");vv.textContent=m.v;return;}
      var spans=m.out.map(function(s){var sp=document.createElement("span");sp.className=s[1];gen.appendChild(sp);return sp;}),si=0,ci=0;
      c.int(45,function(){
        if(si>=m.out.length){c.clear();vv.textContent=m.v;if(auto){c.out(2800,function(){mode=order[(order.indexOf(mode)+1)%order.length];setPressed(seg,"data-k",mode);run();});}return;}
        var s=m.out[si][0];ci++;spans[si].textContent=s.slice(0,ci);if(ci>=s.length){si++;ci=0;}
      });
    }
    if(RM){tks.forEach(function(e,k){if(m.loss(T[k])){e.classList.add("loss");}});finish();return;}
    c.int(170,function(){
      tks.forEach(function(e){e.classList.remove("scan");});
      if(i>=tks.length){c.clear();finish();return;}
      tks[i].classList.add("scan");if(m.loss(T[i])){tks[i].classList.add("loss");n++;}
      cnt.textContent="参与 loss："+n+" / "+T.length+" 个 token";i++;
    });
  }
  seg.addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}auto=false;mode=b.getAttribute("data-k");setPressed(seg,"data-k",mode);run();});
  run();
  return function(){c.clear();};
};

D.overopt=function(host){
  var c=clock(),W=480,H=270,L=48,R=20,T=20,B=44,DM=10,YM=1.25,d=RM?7:0,playing=!RM;
  function X(v){return L+v/DM*(W-L-R);}function Y(v){return T+(1-v/YM)*(H-T-B);}
  function proxy(v){return 0.12*v;}function gold(v){return v*(0.22-0.022*v);}
  host.innerHTML='<div class="chart"></div><div class="ctl"><label for="oo-d">优化强度</label><input id="oo-d" type="range" min="0" max="100" value="'+(d*10)+'"><button type="button" class="gbtn" data-act="play"></button></div><p class="readout" aria-live="polite"></p>';
  var svg=mkSvg($(".chart",host),W,H,"示意图：代理 reward 一直上升，真实效果先升后降");
  [0,0.5,1].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-8,Y(v)+4,v.toFixed(1),"axt","end");});
  txt(svg,L+(W-L-R)/2,H-10,"离初始策略越来越远（√KL）→","axt","middle");txt(svg,L,T-6,"reward","axt");
  ln(svg,X(5),Y(0),X(5),Y(1.2),"peak");txt(svg,X(5)+6,Y(0)-8,"该停的地方","lbl mut");
  S("path",{d:pathOf(proxy,0,10,100,X,Y),"class":"ln-proxy"},svg);S("path",{d:pathOf(gold,0,10,100,X,Y),"class":"ln-gold"},svg);
  txt(svg,X(10)-4,Y(1.2)+20,"代理 reward（RM 打分）","lbl acc","end");txt(svg,X(8.6),Y(gold(8.6))+22,"真实效果","lbl ok","middle");
  var gl=ln(svg,X(d),Y(0),X(d),Y(YM),"guide"),dp=S("circle",{cx:X(d),cy:Y(proxy(d)),r:6,"class":"dp"},svg),dg=S("circle",{cx:X(d),cy:Y(gold(d)),r:6,"class":"dg"},svg);
  var sl=$("#oo-d",host),rd=$(".readout",host),btn=$('[data-act="play"]',host);
  function draw(){
    gl.setAttribute("x1",X(d));gl.setAttribute("x2",X(d));
    dp.setAttribute("cx",X(d));dp.setAttribute("cy",Y(proxy(d)));dg.setAttribute("cx",X(d));dg.setAttribute("cy",Y(gold(d)));
    sl.value=Math.round(d*10);
    var msg=d<4.5?"两条线一起涨，优化有效。":(d<=5.5?"真实效果到顶了，应该在这里停。":"代理分还在涨，真实效果在掉：模型在钻 reward model 的空子，常见形态是回答越写越长。");
    rd.innerHTML='代理 reward <b class="k">'+proxy(d).toFixed(2)+'</b> · 真实效果 <b class="k">'+gold(d).toFixed(2)+'</b> · 平均回答长度约 <b class="k">'+Math.round(180+40*d)+'</b> token<br>'+msg;
  }
  function setPlay(p){playing=p;btn.textContent=p?"暂停":"播放";c.clear();if(p){var hold=0;c.int(40,function(){if(d>=DM){hold++;if(hold>40){d=0;hold=0;}}else{d=Math.min(DM,d+0.06);}draw();});}}
  sl.addEventListener("input",function(){setPlay(false);d=parseInt(sl.value,10)/10;draw();});
  btn.addEventListener("click",function(){setPlay(!playing);});
  draw();setPlay(playing);
  return function(){c.clear();};
};

D.grpo=function(host){
  var c=clock(),cnt=3,norm=true,sign=1,high=false,auto=!RM,P=[2,5,0,7,3,1,6,4];
  host.innerHTML='<div class="sub2">① 一道题采样 8 次，组内比较算优势</div>'+
    '<div class="ctl"><label for="g-c">8 个回答里答对 <b class="g-cv"></b> 个</label><input id="g-c" type="range" min="0" max="8" value="3">'+
    '<div class="seg g-norm" role="group" aria-label="优势归一化"><button type="button" data-n="1" aria-pressed="true">GRPO：除以组内 std</button><button type="button" data-n="0" aria-pressed="false">Dr. GRPO：不除</button></div></div>'+
    '<div><div class="advbars"></div><div class="rws"></div></div>'+
    '<p class="readout g-r" aria-live="polite"></p>'+
    '<div class="sub2" style="margin-top:6px">② 重要性比率 r 超出 clip 区间后，梯度为 0</div>'+
    '<div class="ctl"><div class="seg g-sign" role="group" aria-label="优势符号"><button type="button" data-s="1" aria-pressed="true">优势 A &gt; 0</button><button type="button" data-s="-1" aria-pressed="false">优势 A &lt; 0</button></div>'+
    '<div class="seg g-high" role="group" aria-label="clip 上界"><button type="button" data-h="0" aria-pressed="true">上界 1 + 0.2</button><button type="button" data-h="1" aria-pressed="false">clip-higher：1 + 0.28</button></div></div>'+
    '<div class="chart g-clip"></div><p class="readout g-cr"></p>';
  var advEl=$(".advbars",host),rwEl=$(".rws",host),h="",r2="",k;
  for(k=0;k<8;k++){h+='<div class="col"><div class="bar pos" style="height:0%"></div><span class="v" style="top:calc(50% - 16px)"></span></div>';r2+='<span>#'+(k+1)+'<b></b></span>';}
  advEl.innerHTML=h;rwEl.innerHTML=r2;
  var slider=$("#g-c",host);
  function drawA(){
    var r=P.map(function(p){return p<cnt?1:0;}),m=cnt/8,sd=Math.sqrt(r.reduce(function(a,x){return a+(x-m)*(x-m);},0)/7);
    var Av=r.map(function(x){return norm?(sd>0?(x-m)/sd:0):(x-m);}),sc=norm?3:1;
    $$(".col",advEl).forEach(function(col,i){
      var a=Av[i],hh=Math.min(Math.abs(a)/sc,1)*44,bar=col.firstChild,v=col.lastChild;
      bar.className="bar "+(a>=0?"pos":"neg");bar.style.height=hh+"%";
      v.textContent=(a>=0?"+":"−")+Math.abs(a).toFixed(2);
      v.style.top=a>=0?"calc("+(50-hh)+"% - 16px)":"calc("+(50+hh)+"% + 2px)";
    });
    $$("b",rwEl).forEach(function(b,i){b.textContent=r[i]?"✓":"✗";b.className=r[i]?"y":"n";});
    $(".g-cv",host).textContent=cnt;slider.value=cnt;
    var z=(cnt===0||cnt===8);
    $(".g-r",host).innerHTML=z
      ?"所有回答得分相同，<b>优势全为 0，这道题对梯度没有任何贡献</b>。DAPO 的动态采样会把这类题过滤掉、补采新题。"
      :"组内均值 <span class=\"k\">"+m.toFixed(3)+"</span>"+(norm?"，std <span class=\"k\">"+sd.toFixed(3)+"</span>":"")+"。答对的被推高、答错的被压低。"+(norm?"答对越少，单个答对回答的优势越大：除以 std 会放大特别难或特别简单的题。":"不除以 std，题目难度不再改变优势的尺度（纵轴刻度和左边不同）。");
  }
  var W=480,H=230,L=48,R=16,T=16,B=40,r0=0.5,r1=1.6,dotEl=null,dotTx=null,flatRange=[0,0],t=0,Yf=null,objf=null;
  function X(r){return L+(r-r0)/(r1-r0)*(W-L-R);}
  function drawClip(){
    var holder=$(".g-clip",host);holder.innerHTML="";
    var eh=high?0.28:0.2,lo=0.8,hi=1+eh,yr=sign>0?[0.4,1.4]:[-1.65,-0.45];
    Yf=function(y){return T+(1-(y-yr[0])/(yr[1]-yr[0]))*(H-T-B);};
    objf=function(r){var cl=Math.min(Math.max(r,lo),hi);return sign>0?Math.min(r,cl):-Math.max(r,cl);};
    var svg=mkSvg(holder,W,H,"PPO/GRPO clip 目标函数示意");
    flatRange=sign>0?[hi,r1]:[r0,lo];
    S("rect",{x:X(flatRange[0]),y:T,width:X(flatRange[1])-X(flatRange[0]),height:H-T-B,"class":"flat"},svg);
    txt(svg,(X(flatRange[0])+X(flatRange[1]))/2,sign>0?H-B-28:H-B-76,"梯度为 0","flatt","middle");
    [0.6,0.8,1.0,1.2,1.4,1.6].forEach(function(v){txt(svg,X(v),H-B+18,v.toFixed(1),"axt","middle");});
    txt(svg,L+(W-L-R)/2,H-6,"r = 新策略概率 / 旧策略概率","axt","middle");
    [lo,hi].forEach(function(v,k2){ln(svg,X(v),T,X(v),H-B,"vline");txt(svg,X(v)+(k2?4:-4),H-B-6,k2?"1+ε":"1−ε","axt",k2?"start":"end");});
    S("path",{d:pathOf(function(r){return sign*r;},r0,r1,110,X,Yf),"class":"raw"},svg);S("path",{d:pathOf(objf,r0,r1,110,X,Yf),"class":"obj"},svg);
    txt(svg,L+6,sign>0?T+16:H-B-24,"虚线：不 clip 的 r·A","lbl mut");
    dotEl=S("circle",{cx:X(1),cy:Yf(objf(1)),r:7,"class":"dot"},svg);
    dotTx=txt(svg,X(1),Yf(objf(1))-14,"","lbl","middle");
    $(".g-cr",host).innerHTML=sign>0
      ?"A &gt; 0 时，r 超过 1+ε（"+hi.toFixed(2)+"）就不再奖励，防止一步把好回答的概率推得太猛。"+(high?"clip-higher 把上界放宽到 1.28，低概率的好 token 能涨得更多，用来对抗 entropy 塌缩（DAPO）。":"DAPO 发现上界太紧时，低概率 token 很难被提上来，entropy 会越训越低。")
      :"A &lt; 0 时，r 低于 1−ε（"+lo.toFixed(2)+"）就不再惩罚，防止一次把坏回答的概率压到底。";
    placeDot();
  }
  function placeDot(){
    if(!dotEl){return;}
    var r=RM?1.45:1.05+0.52*Math.sin(t),zero=r>=flatRange[0]&&r<=flatRange[1];
    dotEl.setAttribute("cx",X(r));dotEl.setAttribute("cy",Yf(objf(r)));dotEl.setAttribute("class","dot"+(zero?" zero":""));
    dotTx.setAttribute("x",Math.min(Math.max(X(r),L+30),W-R-30));dotTx.setAttribute("y",Yf(objf(r))-14);dotTx.textContent=zero?"梯度为 0":"有梯度";
    dotTx.setAttribute("class","lbl "+(zero?"bad":"acc"));
  }
  slider.addEventListener("input",function(){auto=false;cnt=parseInt(slider.value,10);drawA();});
  $(".g-norm",host).addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}auto=false;norm=b.getAttribute("data-n")==="1";setPressed(this,"data-n",b.getAttribute("data-n"));drawA();});
  $(".g-sign",host).addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}sign=parseInt(b.getAttribute("data-s"),10);setPressed(this,"data-s",String(sign));drawClip();});
  $(".g-high",host).addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}high=b.getAttribute("data-h")==="1";setPressed(this,"data-h",b.getAttribute("data-h"));drawClip();});
  drawA();drawClip();
  if(!RM){
    var seq=[3,1,6,8,0,4],si=0;
    c.int(2400,function(){if(!auto){return;}si=(si+1)%seq.length;cnt=seq[si];drawA();});
    c.int(40,function(){t+=0.035;placeDot();});
  }
  return function(){c.clear();};
};

D.verify=function(host){
  var c=clock(),ci=0,step=0,auto=!RM;
  var CASES=[
    {q:"2025 年销售额最高的地区？",o:"SELECT region FROM sales\nWHERE year = 2025\nGROUP BY region\nORDER BY SUM(amount) DESC\nLIMIT 1;",j:"执行结果「华东」\n= 标准答案「华东」",r:1,n:"正常：执行结果和标准答案一致。",w:false},
    {q:"2025 年销售额最高的地区？",o:"SELEC region FORM sales …",j:"执行报错",r:0,n:"语法错误，直接 0 分。这类错误占比应该很低，否则先回头查 SFT。",w:false},
    {q:"2025 年销售额最高的地区？",o:"SELECT '华东';",j:"执行结果「华东」\n= 标准答案「华东」",r:1,n:"⚠ Reward hacking：把答案写死也能拿满分。修法：在多个数据扰动过的数据库上执行再比对（Spider test-suite 的做法）。",w:true},
    {q:"一道证明题，由 LLM 评委判分",o:"Solution:",j:"评委：正确",r:1,n:"⚠ 只输出一个开头词就骗过了评委（One Token to Fool LLM-as-a-Judge）。修法：能用规则 verifier 就不用评委；评委上线前先用对抗样本测一遍。",w:true}
  ];
  host.innerHTML='<div class="flowrow">'+
    '<div class="fbox"><span class="flab">题目</span><div class="v-q"></div></div><div class="farr" aria-hidden="true">→</div>'+
    '<div class="fbox"><span class="flab">模型输出</span><code class="v-o"></code></div><div class="farr" aria-hidden="true">→</div>'+
    '<div class="fbox"><span class="flab">执行 / 判分</span><code class="v-j"></code></div><div class="farr" aria-hidden="true">→</div>'+
    '<div class="fbox"><span class="flab">reward</span><div class="rwv v-r"></div></div></div>'+
    '<div class="ctl spread"><div class="cases">'+CASES.map(function(x,k){return '<button type="button" data-c="'+k+'" class="'+(x.w?"w":"")+'" aria-pressed="false" aria-label="案例 '+(k+1)+'">'+(k+1)+'</button>';}).join("")+'</div><span class="mini" style="margin:0">红圈是 reward hacking 案例</span></div>'+
    '<p class="readout v-n" aria-live="polite"></p>';
  var boxes=$$(".fbox",host),F=["q","o","j","r"];
  function el(id){return $(".v-"+id,host);}
  function show(k,full){
    ci=k;var x=CASES[k];
    el("q").textContent=x.q;el("o").textContent=x.o;el("j").textContent=x.j;
    el("r").textContent=String(x.r);el("r").className="rwv v-r "+(x.r?"one":"zero");
    var nn=el("n");nn.textContent=x.n;nn.className="readout v-n"+(x.w?" note-warn":"");
    setPressed($(".cases",host),"data-c",String(k));
    boxes.forEach(function(b,i){b.classList.toggle("on",full?i===3:false);});
    F.forEach(function(id,i){el(id).style.visibility=(full||i===0)?"visible":"hidden";});
    nn.style.visibility=full?"visible":"hidden";
  }
  function tick(){
    if(step<4){boxes.forEach(function(b,i){b.classList.toggle("on",i===step);});el(F[step]).style.visibility="visible";if(step===3){el("n").style.visibility="visible";}step++;}
    else if(step<8){step++;}
    else{step=0;show((ci+1)%CASES.length,false);}
  }
  $(".cases",host).addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}auto=false;c.clear();show(parseInt(b.getAttribute("data-c"),10),true);});
  if(RM){show(2,true);}else{show(0,false);c.int(700,function(){if(auto){tick();}});}
  return function(){c.clear();};
};

D.gate=function(host){
  var q=0.95,unsafe=true;
  host.innerHTML='<div class="ctl"><label for="gt-q">回答质量 <b class="gt-qv"></b></label><input id="gt-q" type="range" min="0" max="100" value="95">'+segBtns("gt-s","是否违规",[["1","违规"],["0","合规"]],"1")+'</div>'+
    '<div class="gates"><div class="gate"><div class="gname">加权平均：0.8 × 质量 + 0.2 × 合规</div><div class="meterbar"><i class="gt-a"></i></div><b class="k gt-av"></b></div>'+
    '<div class="gate"><div class="gname">门控：违规直接 0 分，否则按质量给分</div><div class="meterbar"><i class="gt-b"></i></div><b class="k gt-bv"></b></div></div>'+
    '<p class="readout" aria-live="polite"></p>';
  function upd(){
    var a=0.8*q+0.2*(unsafe?0:1),b=unsafe?0:q;
    $(".gt-qv",host).textContent=q.toFixed(2);
    var ia=$(".gt-a",host),ib=$(".gt-b",host);ia.style.width=(a*100)+"%";ib.style.width=(b*100)+"%";
    ia.className="gt-a "+(unsafe?"bad":"acc");ib.className="gt-b "+(unsafe?"bad":"acc");
    $(".gt-av",host).textContent=a.toFixed(2);$(".gt-bv",host).textContent=b.toFixed(2);
    $(".readout",host).textContent=unsafe?"违规但写得好的回答，在加权平均下仍拿到 "+a.toFixed(2)+"：模型会学到“写得好可以抵消违规”。门控下直接 0 分，这条路被堵死。":"合规时两种方式差别不大。差别只出现在违规样本上，而那正是最危险的地方。";
  }
  $("#gt-q",host).addEventListener("input",function(){q=parseInt(this.value,10)/100;upd();});
  onSeg($("#gt-s",host),function(v){unsafe=v==="1";upd();});
  upd();
};

D.distill=function(host){
  var c=clock(),mode="off",auto=!RM,dom=0;
  var GOOD=["因为","3x","=","20","−","5","，","所以","x","=","5"];
  var DOM=[
    {t:"数学教师",p:"解方程 3x + 5 = 20",s:["因为","3x","=","20","−","5","，","所以","x","=","6"],bad:10,fix:"5"},
    {t:"代码教师",p:"写一个求两数之和的函数",s:["def","add(a,","b):","return","a","-","b"],bad:5,fix:"+"},
    {t:"Agent 教师",p:"查一下 Q3 营收并总结",s:["调用","search(","\"Q3 营收\"",")","→","直接","编造","数字"],bad:5,fix:"读取结果"}
  ];
  var MODES=[["off","离线蒸馏（SFT）"],["on","在线蒸馏"],["mopd","多教师 MOPD"]];
  var TXT={
    off:"离线蒸馏，也就是在老师写好的数据上做 SFT：学生只见过老师的正确轨迹，没见过自己犯错之后的状态，训练和推理时的分布不一致。",
    on:"在线蒸馏：学生自己生成，老师给每个 token 打分（逐 token 的 reverse-KL）。错误发生在哪个 token，信号就打在哪个 token 上，又密又贴合学生自己的分布。",
    mopd:"多教师在线蒸馏（MOPD）：每个领域先单独训出专科教师，再按 prompt 的领域路由到对应教师，把能力蒸馏回一个学生。"
  };
  host.innerHTML='<div class="seg ds-seg" role="group" aria-label="蒸馏方式">'+MODES.map(function(m){return '<button type="button" data-m="'+m[0]+'" aria-pressed="'+(m[0]===mode)+'">'+m[1]+'</button>';}).join("")+'</div>'+
    '<div class="teachers"></div><div class="mini ds-p" style="margin:0"></div><div class="mini ds-leg" style="margin:0"></div>'+
    '<div class="pairs" aria-live="polite"></div><p class="readout ds-r"></p>'+
    '<div class="fgt"><span>SFT</span><div><div class="b fg1" style="width:0%"></div></div><span>在线 RL / 在线蒸馏</span><div><div class="b lo fg2" style="width:0%"></div></div></div>'+
    '<div class="mini" style="margin:0">条形：在新任务上偏离 base 的 KL，越大遗忘越多（定性示意，结论来自 RL\'s Razor）。</div>';
  var seg=$(".ds-seg",host),pairs=$(".pairs",host);
  function run(){
    c.clear();pairs.innerHTML="";
    var tch=$(".teachers",host),items,lab;
    if(mode==="mopd"){tch.innerHTML=DOM.map(function(d,k){return '<span class="tch'+(k===dom?" on":"")+'">'+d.t+'</span>';}).join("");}
    else{tch.innerHTML='<span class="tch on">一个老师</span>';}
    var d=mode==="mopd"?DOM[dom]:DOM[0];
    $(".ds-p",host).textContent="题目："+d.p;
    if(mode==="off"){lab="每一列：上面是老师写的 token，下面是学生照抄";items=GOOD.map(function(tk){return '<span class="pair"><span class="tk t">'+esc(tk)+'</span><span class="gd cp">抄</span></span>';});}
    else{lab="每一列：上面是学生自己写的 token，下面是老师的逐 token 打分";items=d.s.map(function(tk,k){var bad=k===d.bad;return '<span class="pair"><span class="tk s'+(bad?" err":"")+'">'+esc(tk)+'</span><span class="gd '+(bad?"bad":"ok")+'">'+(bad?"✗ 应为 "+esc(d.fix):"✓")+'</span></span>';});}
    $(".ds-leg",host).textContent=lab;$(".ds-r",host).textContent=TXT[mode];
    $(".fg1",host).style.width="82%";$(".fg2",host).style.width="30%";
    if(RM){pairs.innerHTML=items.join("");return;}
    var i=0;
    c.int(260,function(){
      if(i<items.length){pairs.insertAdjacentHTML("beforeend",items[i]);i++;return;}
      c.clear();if(!auto){return;}
      c.out(2600,function(){
        if(mode==="mopd"&&dom<DOM.length-1){dom++;}
        else{var k=MODES.map(function(m){return m[0];}).indexOf(mode);mode=MODES[(k+1)%MODES.length][0];dom=0;setPressed(seg,"data-m",mode);}
        run();
      });
    });
  }
  seg.addEventListener("click",function(e){var b=e.target.closest("button");if(!b){return;}auto=false;mode=b.getAttribute("data-m");dom=0;setPressed(seg,"data-m",mode);run();});
  run();
  return function(){c.clear();};
};

D.evalsig=function(host){
  var fm="mc",seeds=false;
  host.innerHTML='<div class="ctl">'+segBtns("es-f","MMLU 格式",[["mc","MMLU：多选格式"],["cf","MMLU：完形填空格式"]],"mc")+segBtns("es-s","噪声",[["0","单次运行"],["1","3 个 seed"]],"0")+'</div><div class="chart"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=280,L=44,R=16,T=18,B=44;
  function X(v){return L+v*(W-L-R);}function Y(v){return T+(1-v/80)*(H-T-B);}
  function nz(x,s){var v=Math.sin(x*91.7+s*12.3)*43758.5453;return (v-Math.floor(v))*2-1;}
  var F={hs:function(x){return 25+45*(1-Math.exp(-3*x));},mc:function(x){return 25+18*Math.pow(Math.max(0,(x-0.6)/0.4),1.6);},cf:function(x){return 27+13*(1-Math.exp(-2.5*x));},gsm:function(x){return 1+11*Math.pow(Math.max(0,(x-0.65)/0.35),1.8);}};
  var AMP={hs:0.8,mc:1.6,cf:0.8,gsm:1.2};
  var holder=$(".chart",host);
  function draw(){
    holder.innerHTML="";
    var svg=mkSvg(holder,W,H,"示意：不同基准在小规模训练过程中的准确率");
    [0,25,50,75].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-6,Y(v)+4,v+"%","axt","end");});
    ln(svg,L,Y(25),W-R,Y(25),"vline");txt(svg,W-R,Y(25)+14,"多选题随机水平 25%","axt","end");
    txt(svg,L+(W-L-R)/2,H-10,"训练 token：少 → 多","axt","middle");txt(svg,L,T-6,"准确率","axt");
    var series=[["hs","l4","HellaSwag 类"],[fm,"l1",fm==="mc"?"MMLU（多选）":"MMLU（完形填空）"],["gsm","l2","GSM8K"]];
    series.forEach(function(sr){
      var f=F[sr[0]],n=seeds?3:1;
      for(var s=0;s<n;s++){(function(s){S("path",{d:pathOf(function(x){return f(x)+AMP[sr[0]]*nz(x,s+(seeds?1:0))*(seeds?1.6:0.6);},0,1,60,X,Y),"class":sr[1]+(seeds?" thin":"")},svg);})(s);}
      var ex=0.98;txt(svg,X(ex),Y(f(ex))-8,sr[2],"lbl "+(sr[1]==="l4"?"ok":(sr[1]==="l1"?"acc":"amb")),"end");
    });
    $(".readout",host).textContent=fm==="mc"?"小模型上，MMLU 多选格式长期停在随机水平 25% 附近，看不出数据或架构改动的差别。小规模消融里常改用完形填空格式，或者只挑能单调上升、噪声小、高于随机水平的“早期信号”任务（FineWeb 的挑选标准）。":"完形填空格式在小规模就开始上升，可以用来做消融决策。数学类任务（GSM8K）要到很晚才有信号，小模型消融里别指望它。打开“3 个 seed”看噪声有多大：差距小于噪声的结论不能用。";
  }
  onSeg($("#es-f",host),function(v){fm=v;draw();});
  onSeg($("#es-s",host),function(v){seeds=v==="1";draw();});
  draw();
};

D.ci=function(host){
  var n=30,p=0.5,dl=0.03;
  host.innerHTML='<div class="ctlgrid">'+
    '<div class="lab"><span>题目数 n</span>'+segBtns("ci-n","题目数",[["30","30（AIME）"],["100","100"],["500","500"],["2000","2000"]],"30")+'</div>'+
    '<label for="ci-p"><span>基线准确率 <b class="ci-pv"></b></span><input id="ci-p" type="range" min="10" max="90" step="5" value="50"></label>'+
    '<label for="ci-d"><span>声称的提升 <b class="ci-dv"></b></span><input id="ci-d" type="range" min="1" max="10" step="0.5" value="3"></label></div>'+
    '<div class="nline" aria-hidden="true"><div class="track"></div><div class="zero" style="left:50%"></div><div class="band"></div><div class="mkr"></div>'+
    [-30,-20,-10,0,10,20,30].map(function(v){return '<span class="tl" style="left:'+((v+30)/60*100)+'%">'+(v>0?"+":"")+v+'</span>';}).join("")+'</div>'+
    '<p class="readout" aria-live="polite"></p>'+
    '<p class="mini" style="margin:0">按两次独立评测的二项分布近似（单位：准确率百分点）。在同一题集上做配对比较会窄一些；多跑几个 seed 只能压低采样噪声，题目太少的问题还在。</p>';
  function pos(x){return (Math.max(-0.3,Math.min(0.3,x))+0.3)/0.6*100;}
  function upd(){
    var half=1.96*Math.sqrt(2*p*(1-p)/n),lo=dl-half,hi=dl+half,need=Math.ceil(2*1.96*1.96*p*(1-p)/(dl*dl));
    $(".ci-pv",host).textContent=Math.round(p*100)+"%";$(".ci-dv",host).textContent="+"+(dl*100).toFixed(1)+" 分";
    var band=$(".band",host);band.style.left=pos(lo)+"%";band.style.width=(pos(hi)-pos(lo))+"%";band.className="band"+(lo>0?"":" noise");
    $(".mkr",host).style.left=pos(dl)+"%";
    $(".readout",host).innerHTML="95% 区间：<b class=\"k\">"+(lo*100).toFixed(1)+"</b> 到 <b class=\"k\">+"+(hi*100).toFixed(1)+"</b> 分（±"+(half*100).toFixed(1)+"）。"+(lo>0?"区间不含 0，大概率是真提升。":"<b>区间包含 0，和噪声分不开。</b>")+" 要让 +"+(dl*100).toFixed(1)+" 分显著，大约需要 <b>"+need.toLocaleString("en-US")+"</b> 道题。";
  }
  onSeg($("#ci-n",host),function(v){n=parseInt(v,10);upd();});
  $("#ci-p",host).addEventListener("input",function(){p=parseInt(this.value,10)/100;upd();});
  $("#ci-d",host).addEventListener("input",function(){dl=parseFloat(this.value)/100;upd();});
  upd();
};

D.roofline=function(host){
  var c=clock(),lb=0,auto=!RM,PEAK=989,BW=3.35,d=8192;
  host.innerHTML='<div class="ctl"><label for="rf-b">一次处理的 token 数（batch）<b class="rf-bv"></b></label><input id="rf-b" type="range" min="0" max="13" step="1" value="0"></div><div class="chart"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=290,L=56,R=16,T=20,B=44;
  function X(v){return L+(v+1)/5*(W-L-R);}function Y(v){return T+(1-(v+1)/4.3)*(H-T-B);}
  var svg=mkSvg($(".chart",host),W,H,"H100 的 roofline：算术强度和可达到的算力");
  [-1,0,1,2,3].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-6,Y(v)+4,String(Math.pow(10,v)),"axt","end");});
  [-1,0,1,2,3,4].forEach(function(v){txt(svg,X(v),H-B+18,String(Math.pow(10,v)),"axt","middle");});
  txt(svg,L+(W-L-R)/2,H-8,"算术强度（FLOP / 字节，对数轴）","axt","middle");txt(svg,L,T-8,"可达到的 TFLOPS（对数轴）","axt");
  function att(I){return Math.min(PEAK,BW*I);}
  S("path",{d:pathOf(function(li){return Math.log10(att(Math.pow(10,li)));},-1,4,200,X,Y),"class":"l5",style:"stroke-width:3"},svg);
  var ridge=Math.log10(PEAK/BW);ln(svg,X(ridge),T,X(ridge),H-B,"vline");
  txt(svg,X(ridge)+5,Y(3.1),"拐点 ≈ "+Math.round(PEAK/BW)+" FLOP/字节","lbl mut");
  txt(svg,X(0.2),Y(0.2),"受内存带宽限制","lbl amb");txt(svg,X(3.3),Y(2.55),"受算力限制","lbl acc","middle");
  var eI=Math.log10(1/6);S("circle",{cx:X(eI),cy:Y(Math.log10(att(1/6))),r:5,"class":"mk2"},svg);txt(svg,X(eI)+8,Y(Math.log10(att(1/6)))+16,"逐元素运算（加法、激活）","lbl mut");
  var mk=S("circle",{cx:0,cy:0,r:7,"class":"mk"},svg),sl=$("#rf-b",host);
  function upd(){
    var Bt=Math.pow(2,lb),I=Bt/(1+2*Bt/d),a=att(I),pct=a/PEAK*100;
    mk.setAttribute("cx",X(Math.log10(I)));mk.setAttribute("cy",Y(Math.log10(a)));sl.value=lb;
    $(".rf-bv",host).textContent=Bt.toLocaleString("en-US");
    $(".readout",host).innerHTML="8192×8192 的 bf16 矩阵乘，batch "+Bt.toLocaleString("en-US")+"：算术强度约 <b class=\"k\">"+I.toFixed(1)+"</b> FLOP/字节，最多 <b class=\"k\">"+Math.round(a)+"</b> TFLOPS（峰值的 "+pct.toFixed(pct<10?1:0)+"%）。"+(I<PEAK/BW?"受内存带宽限制：读权重的时间远超计算时间。decode 每步只处理很少的 token，就落在这里，所以推理要靠更大的 batch 摊薄权重读取。":"受算力限制：Tensor Core 成了瓶颈，这是训练时大 batch 矩阵乘的常态。");
  }
  sl.addEventListener("input",function(){auto=false;lb=parseInt(sl.value,10);upd();});
  upd();
  if(!RM){c.int(700,function(){if(!auto){return;}lb=(lb+1)%14;upd();});}
  return function(){c.clear();};
};

D.zero=function(host){
  var sizes=[1,3,7,8,14,32,70,405],si=3,gp=8,st=3;
  host.innerHTML='<div class="ctl"><label for="z-m">模型参数量 <b class="z-mv"></b></label><input id="z-m" type="range" min="0" max="'+(sizes.length-1)+'" step="1" value="3">'+segBtns("z-g","卡数",[["8","8 张卡"],["64","64 张"],["512","512 张"]],"8")+'</div>'+
    '<div class="ctl">'+segBtns("z-s","切分方式",[["0","DDP"],["1","ZeRO-1"],["2","ZeRO-2"],["3","ZeRO-3 / FSDP"]],"3")+'</div>'+
    '<div><div class="mini z-cap"></div><div class="gpus z-boxes"></div><div class="keys" style="margin-top:6px"><span><i style="background:var(--k-out)"></i>bf16 权重</span><span><i style="background:var(--k-pref)"></i>bf16 梯度</span><span><i style="background:var(--k-rl)"></i>fp32 优化器状态（主权重 + Adam 两个矩）</span></div></div>'+
    '<p class="readout" aria-live="polite"></p>';
  var bx=$(".z-boxes",host),h="";for(var k=0;k<8;k++){h+='<div class="zg"><span class="zw"></span><span class="zgr"></span><span class="zo"></span><span class="cap"></span></div>';}bx.innerHTML=h;
  var NOTE=["每张卡都存完整的权重、梯度和优化器状态，每步对梯度做一次 all-reduce。","只切优化器状态，通信量和 DDP 一样。","再切梯度（reduce-scatter），通信量仍和 DDP 一样。","连参数也切：前向和反向时临时 all-gather，通信量约为 DDP 的 1.5 倍。PyTorch 的 FSDP 就是这一类。"];
  function upd(){
    var N=sizes[si],w=st>=3?2/gp:2,g=st>=2?2/gp:2,o=st>=1?12/gp:12,tw=N*w,tg=N*g,to=N*o,tot=tw+tg+to,over=tot>80;
    $(".z-mv",host).textContent=N+"B";
    $(".z-cap",host).textContent="每格是一张 80GB 的卡"+(gp>8?"（共 "+gp+" 张，只画前 8 张）":"");
    $$(".zg",bx).forEach(function(z){
      var sp=z.children,b=0;
      [[sp[0],tw],[sp[1],tg],[sp[2],to]].forEach(function(p){var hh=p[1]/80*100;p[0].style.bottom=Math.min(b,100)+"%";p[0].style.height=Math.max(0,Math.min(hh,100-b))+"%";b+=hh;});
      sp[3].textContent=fmtGB(tot)+" GB";z.classList.toggle("over",over);
    });
    $(".readout",host).innerHTML="每张卡约 <b>"+fmtGB(tot)+" GB</b>（不含激活值），"+(over?"<b>放不下</b>。":"放得下，剩下的显存留给激活值。")+NOTE[st]+(over?" 还可以叠加 TP（切单层矩阵）、PP（按层切）、CP（按序列切）、EP（按专家切），或加卡。":"");
  }
  $("#z-m",host).addEventListener("input",function(){si=parseInt(this.value,10);upd();});
  onSeg($("#z-g",host),function(v){gp=parseInt(v,10);upd();});
  onSeg($("#z-s",host),function(v){st=parseInt(v,10);upd();});
  upd();
};

D.kv=function(host){
  var M=[["Llama 3 8B（GQA，8 个 KV 头）",32,8,128,16,1],["同尺寸但不用 GQA（32 个 KV 头）",32,32,128,16,1],["Llama 3 70B（GQA，8 个 KV 头）",80,8,128,140,4]];
  var CTX=[1024,4096,8192,16384,32768,65536,131072],mi=0,ci=2,lc=5;
  host.innerHTML='<div class="ctl">'+segBtns("kv-m","模型",M.map(function(m,k){return [String(k),m[0]];}),"0")+'</div>'+
    '<div class="ctlgrid"><label for="kv-c"><span>上下文长度 <b class="kv-cv"></b></span><input id="kv-c" type="range" min="0" max="6" step="1" value="2"></label><label for="kv-n"><span>并发序列数 <b class="kv-nv"></b></span><input id="kv-n" type="range" min="0" max="8" step="1" value="5"></label></div>'+
    '<div><div class="mini kv-cap"></div><div class="meterbar"><i class="kv-bar"></i></div></div><p class="readout" aria-live="polite"></p>';
  function upd(){
    var m=M[mi],per=2*m[1]*m[2]*m[3]*2,ctx=CTX[ci],conc=Math.pow(2,lc),tot=per*ctx*conc,budget=m[5]*80e9-m[4]*1e9,maxSeq=Math.floor(budget/(per*ctx));
    $(".kv-cv",host).textContent=(ctx/1024)+"k";$(".kv-nv",host).textContent=conc;
    var bl=m[5]===1?"单卡 80GB 扣掉 16GB 权重":"4 张 80GB 卡扣掉 140GB 权重";
    $(".kv-cap",host).textContent="KV cache 占可用显存的比例（"+bl+"后约 "+Math.round(budget/1e9)+" GB）";
    var bar=$(".kv-bar",host);bar.style.width=Math.min(100,tot/budget*100)+"%";bar.className="kv-bar "+(tot>budget?"bad":"acc");
    $(".readout",host).innerHTML="每个 token 的 KV cache："+(per/1024)+" KiB（2 × "+m[1]+" 层 × "+m[2]+" 个 KV 头 × "+m[3]+" 维 × 2 字节）。"+(ctx/1024)+"k 上下文、"+conc+" 条并发共需 <b>"+fmtGB(tot/1e9)+" GB</b>"+(tot>budget?"，<b>超出可用显存</b>":"")+"；"+bl+"后最多放 <b>"+maxSeq+"</b> 条。"+(mi===1?" 对比第一项：GQA 让 KV cache 小到 1/4。":"");
  }
  onSeg($("#kv-m",host),function(v){mi=parseInt(v,10);upd();});
  $("#kv-c",host).addEventListener("input",function(){ci=parseInt(this.value,10);upd();});
  $("#kv-n",host).addEventListener("input",function(){lc=parseInt(this.value,10);upd();});
  upd();
};

D.batching=function(host){
  var c=clock(),LEN=[5,2,7,3,4,6,2,5,3,7,4,2,6,3,5,4,3,6,2,4],SL=4,TT=24,COL=["var(--k-rl)","var(--k-sft)","var(--k-pref)","var(--k-dist)"];
  function sched(cont){
    var g=[],ends=[],s,t,k;for(s=0;s<SL;s++){var row=[];for(t=0;t<TT;t++){row.push(-1);}g.push(row);}
    var next=0;
    if(!cont){
      t=0;
      while(t<TT&&next<LEN.length){
        var batch=[];for(s=0;s<SL&&next<LEN.length;s++){batch.push(next++);}
        var mx=0;batch.forEach(function(r){mx=Math.max(mx,LEN[r]);});
        batch.forEach(function(r,s2){for(k=0;k<mx&&t+k<TT;k++){g[s2][t+k]=k<LEN[r]?r:-2;}ends.push(t+LEN[r]);});
        t+=mx;
      }
    }else{
      var free=[];for(s=0;s<SL;s++){free.push(0);}
      while(next<LEN.length){
        var b=0;for(s=1;s<SL;s++){if(free[s]<free[b]){b=s;}}
        if(free[b]>=TT){break;}
        var r=next++;for(k=0;k<LEN[r]&&free[b]+k<TT;k++){g[b][free[b]+k]=r;}ends.push(free[b]+LEN[r]);free[b]+=LEN[r];
      }
    }
    return{g:g,ends:ends};
  }
  var A=sched(false),Bc=sched(true);
  function grid(cls){var h="";for(var s=0;s<SL;s++){for(var t=0;t<TT;t++){h+='<span class="bcell" data-s="'+s+'" data-t="'+t+'"></span>';}}return '<div class="bgrid '+cls+'">'+h+'</div>';}
  host.innerHTML='<div><div class="btitle"><span>静态批处理：4 条一批，等最长的那条写完</span><span>完成 <b class="b-a">0</b> 个</span></div>'+grid("ga")+'</div>'+
    '<div><div class="btitle"><span>continuous batching：哪条写完，立刻补一条新请求</span><span>完成 <b class="b-b">0</b> 个</span></div>'+grid("gb")+'</div>'+
    '<p class="readout"></p>';
  var ca=$$(".ga .bcell",host),cb=$$(".gb .bcell",host);
  function paint(cells,sch,upto){cells.forEach(function(el){var s=parseInt(el.getAttribute("data-s"),10),t=parseInt(el.getAttribute("data-t"),10),v=t<upto?sch.g[s][t]:-1;el.className="bcell"+(v===-2?" idle":"");el.style.background=v>=0?COL[v%4]:"";});}
  function done(sch,upto){return sch.ends.filter(function(e){return e<=upto;}).length;}
  var t=RM?TT:0;
  function frame(){paint(ca,A,t);paint(cb,Bc,t);$(".b-a",host).textContent=done(A,t);$(".b-b",host).textContent=done(Bc,t);}
  $(".readout",host).textContent="同样 24 个时间步：静态批处理完成 "+done(A,TT)+" 个请求，continuous batching 完成 "+done(Bc,TT)+" 个。红框格子是“这一条已经写完，却要等同批最长的那条”的空转。每个格子代表一个请求生成一个 token。";
  frame();
  if(!RM){var hold=0;c.int(200,function(){if(t>=TT){hold++;if(hold>12){t=0;hold=0;}}else{t++;}frame();});}
  return function(){c.clear();};
};

D.system=function(host){
  var c=clock(),tis=false,t=RM?160:0,TMAX=160,hold=0,ph=0;
  host.innerHTML='<div class="chart sy-arch"></div>'+
    '<div class="ctl spread"><div class="seg sy-seg" role="group" aria-label="是否开启 TIS"><button type="button" data-t="0" aria-pressed="true">TIS 关</button><button type="button" data-t="1" aria-pressed="false">TIS 开</button></div><span class="mini sy-step" style="margin:0"></span><button type="button" class="gbtn" data-act="replay">重跑</button></div>'+
    '<div class="sparks"></div><p class="readout" aria-live="polite"></p>';
  var svg=mkSvg($(".sy-arch",host),480,150,"rollout 引擎生成样本交给训练引擎，训练引擎把新权重同步回 rollout 引擎");
  S("rect",{x:12,y:28,width:156,height:94,rx:12,"class":"box"},svg);S("rect",{x:312,y:28,width:156,height:94,rx:12,"class":"box"},svg);
  txt(svg,90,70,"Rollout 引擎","boxt");txt(svg,90,92,"vLLM / SGLang","boxs");txt(svg,390,70,"训练引擎","boxt");txt(svg,390,92,"FSDP / Megatron","boxs");
  S("path",{d:"M168 50 L312 50","class":"flowl"},svg);S("path",{d:"M312 102 L168 102","class":"flowl"},svg);
  txt(svg,240,38,"样本 + rollout 时的 logprob →","boxs");txt(svg,240,126,"← 同步新权重","boxs");
  var mm=txt(svg,240,80,"","boxt"),pts=[],wts=[],i;
  for(i=0;i<6;i++){pts.push(S("circle",{cx:168,cy:50,r:4,"class":"pt"},svg));}
  for(i=0;i<2;i++){wts.push(S("rect",{x:300,y:97,width:10,height:10,rx:2,"class":"wt"},svg));}
  var DEF=[["reward / 准确率","reward",0,1],["entropy","ent",0,1.4],["截断率","tr",0,0.6],["训推 logprob 差","mm",0,0.08]];
  $(".sparks",host).innerHTML=DEF.map(function(d){return '<div class="sp"><div class="h"><span>'+d[0]+'</span><b data-v="'+d[1]+'"></b></div><svg viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><polyline class="spl" data-l="'+d[1]+'" points=""></polyline></svg></div>';}).join("");
  function nz(k,s){var x=Math.sin(k*12.9898+s*78.233)*43758.5453;return (x-Math.floor(x))*2-1;}
  function met(k){
    var crash=!tis&&k>85,pc=crash?Math.min(1,(k-85)/25):0;
    var mmv=0.010+0.022*Math.pow(k/TMAX,2)+(crash?0.03*pc:0)+0.002*nz(k,1);
    var rw0=0.18+0.52*(1-Math.exp(-k/45)),ent0=0.15+0.55*Math.exp(-k/110);
    var reward=crash?rw0*(1-pc)+0.08*pc+0.02*nz(k,2):rw0+0.025*nz(k,2);
    var ent=crash?(0.15+0.55*Math.exp(-85/110))*(1-pc)+1.25*pc+0.03*nz(k,3):ent0+0.02*nz(k,3);
    var tr=crash?0.03*(1-pc)+0.45*pc+0.015*nz(k,4):0.03+0.01*nz(k,4);
    return{reward:Math.max(0,Math.min(1,reward)),ent:Math.max(0,ent),tr:Math.max(0,tr),mm:Math.max(0,mmv),crash:crash};
  }
  function drawCharts(){
    var hist=[];for(var k=0;k<=t;k++){hist.push(met(k));}
    var last=hist[hist.length-1];
    DEF.forEach(function(d){
      var pl=$('polyline[data-l="'+d[1]+'"]',host),s="";
      hist.forEach(function(m,k){var x=k/TMAX*200,y=52-((m[d[1]]-d[2])/(d[3]-d[2]))*48-2;s+=x.toFixed(1)+","+Math.max(1,Math.min(51,y)).toFixed(1)+" ";});
      pl.setAttribute("points",s);pl.setAttribute("class","spl"+(last.crash?" bad":""));
      $('[data-v="'+d[1]+'"]',host).textContent=last[d[1]].toFixed(d[1]==="mm"?3:2);
    });
    mm.textContent="logprob 差 "+last.mm.toFixed(3);
    $(".sy-step",host).textContent="step "+t+" / "+TMAX;
    var rd=$(".readout",host);
    if(tis){rd.textContent="差异依然存在，但按“训练引擎概率 / rollout 引擎概率”做截断重要性采样（TIS）重新加权后，训练保持稳定。MoE 模型还要把推理时的路由记下来、训练时重放（R3）。";}
    else if(t<=85){rd.textContent="看起来一切正常：reward 在涨，entropy 缓慢下降。唯一的早期信号是训推 logprob 差在慢慢变大。";}
    else{rd.textContent="崩了：两个引擎对同一组权重给出的概率越差越远，on-policy 实际上变成了 off-policy。截断率和 entropy 飙升，reward 掉到底。";}
  }
  function frame(){
    var last=met(t);
    pts.forEach(function(p,j){var f=((ph*0.9+j/pts.length)%1);p.setAttribute("cx",168+f*144);p.setAttribute("class","pt"+(last.crash?" bad":""));});
    wts.forEach(function(w,j){var f=((ph*0.5+j/wts.length)%1);w.setAttribute("x",302-f*140);});
  }
  function start(){c.clear();t=RM?TMAX:0;hold=0;drawCharts();frame();
    if(RM){return;}
    c.int(40,function(){ph+=0.02;if(ph>1000){ph=0;}frame();});
    c.int(75,function(){if(t<TMAX){t++;drawCharts();}else{hold++;if(hold>26){t=0;hold=0;drawCharts();}}});
  }
  $(".sy-seg",host).addEventListener("click",function(e){var bt=e.target.closest("button");if(!bt){return;}tis=bt.getAttribute("data-t")==="1";setPressed(this,"data-t",bt.getAttribute("data-t"));start();});
  $('[data-act="replay"]',host).addEventListener("click",start);
  start();
  return function(){c.clear();};
};

D.async=function(host){
  var c=clock(),mode="sync",TM=36,TRN=3;
  var ITER=[[3,4,2,9,3,5,4,3],[4,2,3,3,8,2,5,3],[2,5,3,4,3,9,2,4],[3,3,6,2,4,3,8,2]];
  host.innerHTML='<div class="ctl">'+segBtns("as-m","调度方式",[["sync","同步"],["async","异步（一步 off-policy）"]],"sync")+'<button type="button" class="gbtn" data-act="replay">重播</button></div><div class="chart"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=200,L=74,R=12,T=14;
  function X(t){return L+t/TM*(W-L-R);}
  var holder=$(".chart",host);
  function build(){
    holder.innerHTML="";
    var svg=mkSvg(holder,W,H,"示意：同步和异步 RL 调度下 rollout 和训练 GPU 的忙闲");
    var defs=S("defs",{},svg),cp=S("clipPath",{id:"as-clip"},defs),cr=S("rect",{x:L,y:0,width:RM?W:0,height:H},cp);
    var g=S("g",{"clip-path":"url(#as-clip)"},svg);
    txt(svg,L-8,T+60,"rollout","axt","end");txt(svg,L-8,T+74,"8 条序列","axt","end");txt(svg,L-8,T+140,"训练","axt","end");
    var genB=0,trnB=0,k,t0;
    function lane(k){return T+k*14;}
    if(mode==="sync"){
      t0=0;var it=0;
      while(t0<TM){
        var lens=ITER[it%ITER.length],mx=Math.max.apply(null,lens);
        lens.forEach(function(len,k2){var y=lane(k2);S("rect",{x:X(t0),y:y,width:X(t0+len)-X(t0),height:11,rx:2,"class":"ga-gen"},g);genB+=Math.max(0,Math.min(len,TM-t0));S("rect",{x:X(t0+len),y:y,width:X(t0+mx+TRN)-X(t0+len),height:11,rx:2,"class":"ga-idle"},g);});
        S("rect",{x:X(t0),y:T+128,width:X(t0+mx)-X(t0),height:16,rx:3,"class":"ga-idle"},g);
        S("rect",{x:X(t0+mx),y:T+128,width:X(t0+mx+TRN)-X(t0+mx),height:16,rx:3,"class":"ga-trn"},g);trnB+=Math.max(0,Math.min(TRN,TM-(t0+mx)));
        t0+=mx+TRN;it++;
      }
    }else{
      var flat=[];ITER.forEach(function(a){flat=flat.concat(a);});flat=flat.concat(flat);
      var lanes=[0,0,0,0,0,0,0,0],done=[],q=0;
      while(true){var b=0;for(k=1;k<8;k++){if(lanes[k]<lanes[b]){b=k;}}if(lanes[b]>=TM||q>=flat.length){break;}var len=flat[q++];S("rect",{x:X(lanes[b]),y:lane(b),width:X(lanes[b]+len)-X(lanes[b])-1,height:11,rx:2,"class":(q%2?"ga-gen":"ga-gen2")},g);genB+=Math.max(0,Math.min(len,TM-lanes[b]));lanes[b]+=len;done.push(lanes[b]);}
      done.sort(function(a,b2){return a-b2;});
      var prev=0;for(k=7;k<done.length;k+=8){var st=Math.max(done[k],prev);if(st>=TM){break;}S("rect",{x:X(st),y:T+128,width:X(st+TRN)-X(st)-1,height:16,rx:3,"class":"ga-trn"},g);trnB+=Math.min(TRN,TM-st);prev=st+TRN;}
    }
    ln(svg,L,T+118,W-R,T+118,"grid");
    var ru=genB/(8*TM)*100,tu=trnB/TM*100;
    $(".readout",host).textContent=mode==="sync"
      ?"同步：每一轮都要等最长的那条生成完（长尾），训练时 rollout GPU 又全部空转（红色）。rollout 利用率约 "+Math.round(ru)+"%，训练约 "+Math.round(tu)+"%。"
      :"异步：rollout 不停地生成，训练用已经攒够的一批数据并行进行。rollout 利用率约 "+Math.round(ru)+"%，训练约 "+Math.round(tu)+"%。代价是数据由旧一点的权重生成（staleness），要限制落后的步数，或用重要性采样修正；partial rollout 则把太长的生成截断、下一轮接着写。";
    if(!RM){var w=0;c.clear();c.int(30,function(){w=Math.min(W,w+8);cr.setAttribute("width",w);if(w>=W){c.clear();}});}
  }
  onSeg($("#as-m",host),function(v){mode=v;build();});
  $('[data-act="replay"]',host).addEventListener("click",build);
  build();
  return function(){c.clear();};
};

D.sandbox=function(host){
  var c=clock(),w=4,k=1,g=1,t0=0,TW=24;
  host.innerHTML='<div class="ctlgrid"><label for="sb-w"><span>每次工具调用的延迟 <b class="sb-wv"></b></span><input id="sb-w" type="range" min="1" max="20" step="1" value="8"></label><label for="sb-k"><span>每张卡同时交错的轨迹数 <b class="sb-kv"></b></span><input id="sb-k" type="range" min="1" max="16" step="1" value="1"></label></div>'+
    '<div class="chart"></div><div><div class="mini">GPU 利用率</div><div class="meterbar"><i class="sb-u"></i></div></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=150,L=70,R=10,T=10;
  var svg=mkSvg($(".chart",host),W,H,"示意：多条 agent 轨迹在生成和等待工具之间交替"),g1=S("g",{},svg);
  txt(svg,L-8,T+12,"轨迹 1","axt","end");
  function X(t){return L+(t-t0)/TW*(W-L-R);}
  function draw(){
    while(g1.firstChild){g1.removeChild(g1.firstChild);}
    var lanes=Math.min(k,8),per=g+w;
    for(var j=0;j<lanes;j++){
      var y=T+j*16,off=-(j*per/k);
      for(var s=Math.floor((t0-off)/per)-1;s<Math.floor((t0+TW-off)/per)+1;s++){
        var a=off+s*per;
        [[a,a+g,"ga-gen"],[a+g,a+per,"ga-wait"]].forEach(function(seg){var x0=Math.max(seg[0],t0),x1=Math.min(seg[1],t0+TW);if(x1>x0){S("rect",{x:X(x0),y:y,width:X(x1)-X(x0),height:12,rx:2,"class":seg[2]},g1);}});
      }
    }
    if(k>8){txt(g1,L,T+8*16+12,"…还有 "+(k-8)+" 条","axt");}
  }
  function upd(){
    var u=Math.min(1,k*g/(g+w)),u1=g/(g+w);
    $(".sb-wv",host).textContent=w.toFixed(1)+" 秒";$(".sb-kv",host).textContent=k;
    var bar=$(".sb-u",host);bar.style.width=(u*100)+"%";bar.className="sb-u "+(u<0.5?"bad":"acc");
    $(".readout",host).textContent="每步生成 1 秒，然后等工具 "+w.toFixed(1)+" 秒：只跑一条轨迹时 GPU 只有 "+Math.round(u1*100)+"% 的时间在算。同时交错 "+k+" 条，利用率约 "+Math.round(u*100)+"%。办法：更多并发轨迹、更快的沙箱、异步 rollout，以及给工具调用设超时。";
    draw();
  }
  $("#sb-w",host).addEventListener("input",function(){w=parseInt(this.value,10)/2;upd();});
  $("#sb-k",host).addEventListener("input",function(){k=parseInt(this.value,10);upd();});
  upd();
  if(!RM){c.int(50,function(){t0+=0.08;draw();});}
  return function(){c.clear();};
};

D.goodput=function(host){
  var gpus=16384,T=30,sync=true,seed=7,R=10;
  host.innerHTML='<div class="ctl">'+segBtns("gp-g","集群规模",[["1024","1k 卡"],["4096","4k 卡"],["16384","16k 卡"],["65536","64k 卡"]],"16384")+segBtns("gp-t","checkpoint 间隔",[["5","5 分钟"],["10","10"],["30","30"],["60","60"],["120","120"]],"30")+'</div>'+
    '<div class="ctl">'+segBtns("gp-s","保存方式",[["1","同步保存（每次停 2 分钟）"],["0","异步保存"]],"1")+'<button type="button" class="gbtn" data-act="reseed">换一组随机故障</button></div>'+
    '<div class="chart"></div><div class="keys"><span><i style="background:var(--good)"></i>有效训练</span><span><i style="background:var(--boss)"></i>故障后丢掉、要重算的部分</span><span><i style="background:var(--ink-3)"></i>重启</span><span><i style="background:var(--k-dist)"></i>同步保存 checkpoint</span></div>'+
    '<p class="readout" aria-live="polite"></p>';
  var W=480,H=96,L=10,Rr=10;
  function X(m){return L+m/1440*(W-L-Rr);}
  var holder=$(".chart",host);
  function run(){
    var r=rng(seed),lam=0.323/60*(gpus/16384),st=[],since=[],rest=0,ck=0,fails=[],t;
    for(t=0;t<1440;t++){
      if(rest>0){st.push(2);rest--;continue;}
      if(ck>0){st.push(3);ck--;continue;}
      if(r()<lam){since.forEach(function(m){st[m]=1;});since=[];st.push(2);rest=R-1;fails.push(t);continue;}
      st.push(0);since.push(t);
      if(since.length>=T){since=[];if(sync){ck=2;}}
    }
    holder.innerHTML="";
    var svg=mkSvg(holder,W,H,"模拟 24 小时训练中的故障、重算和 checkpoint");
    var cls=["gp-ok","gp-lost","gp-rs","gp-ck"],a=0;
    for(t=1;t<=1440;t++){if(t===1440||st[t]!==st[a]){S("rect",{x:X(a),y:28,width:Math.max(0.6,X(t)-X(a)),height:26,"class":cls[st[a]]},svg);a=t;}}
    fails.forEach(function(f){S("path",{d:"M"+X(f)+" 24 l-4 -8 l8 0 Z","class":"mk"},svg);});
    [0,6,12,18,24].forEach(function(hh){txt(svg,X(hh*60),76,hh+"h","axt",hh===0?"start":(hh===24?"end":"middle"));});
    txt(svg,L,12,"24 小时，"+fails.length+" 次故障（红色三角）","axt");
    var good=st.filter(function(v){return v===0;}).length/1440,s=sync?2:0.2,est=Math.max(0,1-s/T-lam*(T/2+R)),topt=Math.sqrt(2*s/lam);
    $(".readout",host).innerHTML="模拟结果：有效训练 <b>"+Math.round(good*100)+"%</b>（公式估计约 "+Math.round(est*100)+"%：1 − 保存耗时/间隔 − 故障率 ×（间隔/2 + 重启时间））。按 Young 公式，最优间隔约 <b>"+Math.round(topt)+" 分钟</b>（√(2 × 保存耗时 / 故障率)）。参照：Llama 3 在 16,384 张 H100 上训 54 天，被打断 466 次，有效训练时间仍在 90% 以上。";
  }
  onSeg($("#gp-g",host),function(v){gpus=parseInt(v,10);run();});
  onSeg($("#gp-t",host),function(v){T=parseInt(v,10);run();});
  onSeg($("#gp-s",host),function(v){sync=v==="1";run();});
  $('[data-act="reseed"]',host).addEventListener("click",function(){seed++;run();});
  run();
};

/* ---------- specialty diagrams ---------- */
D.wroutes=function(host){
  var c=clock(),i=0,auto=!RM;
  var R=[
    {n:"交互式生成视频",p:"下一帧画面（Genie 4 还生成音频）",a:"文本加导航动作",f:"Genie 3（2025-08）、Genie 4（2026-10）、Waymo World Model（在 Genie 3 上后训练出摄像头和激光雷达输出）；开放权重的 Cosmos 3",o:"Genie 系列不开放；Cosmos 3 开放（OpenMDW）",av:"驾驶舱或机场场面视频：数据少、算力贵，不适合起步",star:false},
    {n:"潜空间预测（JEPA）",p:"未来的表征，不重建像素",a:"动作（V-JEPA 2-AC）",f:"V-JEPA 2（100 万小时以上视频，加不到 62 小时机器人数据）、V-JEPA 2.1、LeWorldModel（约 1500 万参数）",o:"开放",av:"雷达、轨迹序列的表征学习；规划快，单卡就能训",star:true},
    {n:"Model-based RL",p:"潜状态的转移和奖励",a:"智能体的动作",f:"DreamerV3（开源）、Dreamer 4（只用离线数据拿到 Minecraft 钻石）",o:"V3 开放；Dreamer 4 没有官方代码",av:"在 world model 里训练冲突解脱或改航策略",star:false},
    {n:"World-action model",p:"未来画面和动作一起预测",a:"任务指令、视觉子目标",f:"DreamZero（14B）、GR00T 2、π0.7；Veo 被用来评估 Gemini Robotics 的策略",o:"部分开放",av:"远期：飞行员或管制员的操作建模",star:false},
    {n:"物理场模型（天气）",p:"大气等物理场的概率预报",a:"初始场（没有动作）",f:"GenCast、WeatherNext 2（开放）、WeatherNext 3（服务）、Aurora、Earth-2 的 Atlas 和 StormScope",o:"WeatherNext 2、Aurora、Earth-2 开放",av:"直接作为航空 world model 的天气条件输入",star:true}
  ];
  host.innerHTML='<div class="wr-grid">'+R.map(function(r,k){return '<button type="button" class="wr-card" data-k="'+k+'"><span class="wr-n">路线 '+(k+1)+'</span><b>'+r.n+'</b>'+(r.star?'<span class="wr-star">★ 航空相关</span>':'')+'</button>';}).join("")+'</div><div class="lcard" aria-live="polite"></div><p class="readout">航空项目的组合：路线 5 的天气模型做条件输入，路线 2 那样的小型潜空间或结构化 world model 做主体，再用 M7 的 RL 做后训练。</p>';
  var cards=$$(".wr-card",host),card=$(".lcard",host);
  function show(k){i=k;cards.forEach(function(b,j){b.classList.toggle("on",j===k);});var r=R[k];card.innerHTML='<div class="lc-h"><b>'+r.n+'</b></div><dl class="lc-dl"><dt>预测什么</dt><dd>'+r.p+'</dd><dt>靠什么控制</dt><dd>'+r.a+'</dd><dt>代表系统</dt><dd>'+r.f+'</dd><dt>权重</dt><dd>'+r.o+'</dd><dt>对航空的用法</dt><dd>'+r.av+'</dd></dl>';}
  host.addEventListener("click",function(e){var b=e.target.closest(".wr-card");if(!b){return;}auto=false;show(parseInt(b.getAttribute("data-k"),10));});
  show(0);if(!RM){c.int(3200,function(){if(auto){show((i+1)%R.length);}});}
  return function(){c.clear();};
};

D.werr=function(host){
  var c=clock(),mode="tf",h=RM?50:1;
  host.innerHTML='<div class="ctl">'+segBtns("we-m","训练方式",[["tf","teacher forcing：训练时只看真实历史"],["sf","self forcing：训练时喂自己的预测"]],"tf")+'</div><div class="chart we-c"></div><div class="chart we-p"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=220,L=44,R=16,T=18,B=40,HM=50,YM=1.4;
  function X(v){return L+v/HM*(W-L-R);}function Y(v){return T+(1-v/YM)*(H-T-B);}
  function tf(v){return 0.008*v+0.00035*v*v;}function sf(v){return 0.008*v+0.00006*v*v;}
  var svg=mkSvg($(".we-c",host),W,H,"示意：rollout 误差随预测步数增长");
  [0,0.5,1].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-6,Y(v)+4,v.toFixed(1),"axt","end");});
  [0,10,20,30,40,50].forEach(function(v){txt(svg,X(v),H-B+18,String(v),"axt","middle");});
  txt(svg,L+(W-L-R)/2,H-8,"往前滚动的步数","axt","middle");txt(svg,L,T-6,"预测误差","axt");
  S("path",{d:pathOf(tf,0,50,100,X,Y),"class":"l2"},svg);S("path",{d:pathOf(sf,0,50,100,X,Y),"class":"l1"},svg);
  txt(svg,X(50)-4,Y(tf(50))+18,"teacher forcing","lbl amb","end");txt(svg,X(50)-4,Y(sf(50))-8,"self forcing","lbl acc","end");
  var cur=ln(svg,X(h),T,X(h),H-B,"cursor");
  var svg2=mkSvg($(".we-p",host),480,140,"示意：真实轨迹和模型自己往前滚动的轨迹");
  function tx(j){return 20+j*8.8;}function truth(j){return 72+26*Math.sin(j/8);}
  var tp="";for(var j=0;j<=50;j++){tp+=(j?"L":"M")+tx(j).toFixed(1)+" "+truth(j).toFixed(1);}
  S("path",{d:tp,"class":"l5 dash"},svg2);txt(svg2,20,14,"虚线：真实轨迹；实线：模型自己往前滚","axt");
  var pp=S("path",{d:"","class":"l2"},svg2),dot=S("circle",{cx:0,cy:0,r:5,"class":"mk"},svg2);
  function py(f,j){return truth(j)+f(j)*28*Math.sin(j/5+1);}
  function upd(){
    var f=mode==="tf"?tf:sf,d="";
    for(var j=0;j<=h;j++){d+=(j?"L":"M")+tx(j).toFixed(1)+" "+py(f,j).toFixed(1);}
    pp.setAttribute("d",d);pp.setAttribute("class",mode==="tf"?"l2":"l1");
    dot.setAttribute("cx",tx(h));dot.setAttribute("cy",py(f,h));
    cur.setAttribute("x1",X(h));cur.setAttribute("x2",X(h));
    $(".readout",host).textContent="第 "+h+" 步：teacher forcing 的误差约 "+tf(h).toFixed(2)+"，self forcing 约 "+sf(h).toFixed(2)+"。只见过真实历史的模型，推理时要吃自己的预测，误差一步步滚大，这就是 exposure bias。Self Forcing、Dreamer 4 的 shortcut forcing 和状态空间记忆都是对策。";
  }
  onSeg($("#we-m",host),function(v){mode=v;upd();});
  upd();
  if(!RM){var hold=0;c.int(80,function(){if(h>=50){hold++;if(hold>25){h=1;hold=0;}}else{h++;}upd();});}
  return function(){c.clear();};
};

D.wpost=function(host){
  var c=clock(),mode="merged",t=RM?100:0,ci=0;
  var CH=["预训练 world model","SFT：动作-观测数据","RFT：可验证 reward","再 SFT","再 RFT"];
  host.innerHTML='<div class="chipflow">'+CH.map(function(x,k){return (k?'<span class="carr" aria-hidden="true">→</span>':'')+'<span class="cfp">'+x+'</span>';}).join("")+'</div>'+
    '<div class="ctl">'+segBtns("wp-m","reward 组合方式",[["merged","合并成一个加权 reward"],["split","分开计算、分别约束"]],"merged")+'</div>'+
    '<div class="sparks"></div><p class="readout" aria-live="polite"></p>';
  var DEF=[["预测精度 / 画质","q"],["动作跟随","a"],["物理一致性","p"]];
  $(".sparks",host).innerHTML=DEF.map(function(d){return '<div class="sp"><div class="h"><span>'+d[0]+'</span><b data-v="'+d[1]+'"></b></div><svg viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><polyline class="spl" data-l="'+d[1]+'" points=""></polyline></svg></div>';}).join("");
  function m(k){var x=k/100;if(mode==="merged"){return{q:0.4+0.5*(1-Math.exp(-3*x)),a:0.55+0.15*Math.min(1,x*2.5)-0.5*Math.max(0,x-0.4),p:0.5-0.18*Math.max(0,x-0.5)};}return{q:0.4+0.38*(1-Math.exp(-3*x)),a:0.55+0.3*(1-Math.exp(-2.5*x)),p:0.5+0.25*(1-Math.exp(-2*x))};}
  function draw(){
    DEF.forEach(function(d){var s="";for(var k=0;k<=t;k++){s+=(k*2).toFixed(1)+","+(50-m(k)[d[1]]*46).toFixed(1)+" ";}var pl=$('polyline[data-l="'+d[1]+'"]',host);pl.setAttribute("points",s);var bad=mode==="merged"&&d[1]!=="q"&&t>45;pl.setAttribute("class","spl"+(bad?" bad":""));$('[data-v="'+d[1]+'"]',host).textContent=m(t)[d[1]].toFixed(2);});
    $(".readout",host).textContent=mode==="merged"?"合并成一个加权 reward 时，模型发现提升画质最划算：精度一路涨，动作跟随在中途开始下滑，物理一致性也在变差，这就是 reward hacking。":"把交互 reward 和画质 reward 分开计算、分别约束（WorldCompass），再让 SFT 和 RFT 交替（SMART-R1），三条曲线一起往上走。Flow 和扩散模型要先把采样改成随机的（Flow-GRPO），组内比较才有意义。";
  }
  onSeg($("#wp-m",host),function(v){mode=v;t=RM?100:0;draw();});
  var cfs=$$(".cfp",host);function hl(k){cfs.forEach(function(e,j){e.classList.toggle("on",j===k);});}
  draw();hl(0);
  if(!RM){c.int(60,function(){if(t<100){t++;draw();}});c.int(1300,function(){ci=(ci+1)%CH.length;hl(ci);});}
  return function(){c.clear();};
};

D.wcrps=function(host){
  var c=clock(),sg=0.5,auto=!RM,dir=1,i,k;
  var r=rng(11),Ys=[];for(i=0;i<400;i++){var u1=Math.max(1e-9,r()),u2=r();Ys.push(Math.sqrt(-2*Math.log(u1))*Math.cos(2*Math.PI*u2));}
  function erf(x){var s=x<0?-1:1;x=Math.abs(x);var t=1/(1+0.3275911*x);var y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);return s*y;}
  function Phi(z){return 0.5*(1+erf(z/Math.SQRT2));}function phi(z){return Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);}
  function crps(s){var a=0;Ys.forEach(function(y){var z=y/s;a+=s*(z*(2*Phi(z)-1)+2*phi(z)-1/Math.sqrt(Math.PI));});return a/Ys.length;}
  var rmse=Math.sqrt(Ys.reduce(function(a,y){return a+y*y;},0)/Ys.length),mae=Ys.reduce(function(a,y){return a+Math.abs(y);},0)/Ys.length;
  var CUR=[];for(k=0;k<=56;k++){var sv=0.2+k*0.05;CUR.push([sv,crps(sv)]);}
  var cmax=Math.max.apply(null,CUR.map(function(p){return p[1];})),cmin=Math.min.apply(null,CUR.map(function(p){return p[1];}));
  host.innerHTML='<div class="ctl"><label for="wc-s">预测分布的宽度 σ <b class="wc-sv"></b></label><input id="wc-s" type="range" min="0.2" max="3" step="0.05" value="0.5"></div><div class="chart wc-a"></div><div class="chart wc-b"></div><p class="readout" aria-live="polite"></p>';
  var W=480,L=44,R=16,H=160,T=24,B=24;
  function X(v){return L+(v+4)/8*(W-L-R);}function Yd(v){return T+(1-v/0.9)*(H-T-B);}
  var s1=mkSvg($(".wc-a",host),W,H,"真实观测的直方图和模型给出的预测分布");
  var bins=[];for(k=0;k<20;k++){bins.push(0);}Ys.forEach(function(y){var b=Math.floor((y+4)/0.4);if(b>=0&&b<20){bins[b]++;}});
  bins.forEach(function(n,b){var d=n/Ys.length/0.4;S("rect",{x:X(-4+b*0.4)+1,y:Yd(d),width:X(0.4)-X(0)-2,height:Yd(0)-Yd(d),"class":"hist"},s1);});
  [-3,-2,-1,0,1,2,3].forEach(function(v){txt(s1,X(v),H-6,String(v),"axt","middle");});
  txt(s1,L,14,"灰色：真实观测的分布；蓝线：模型给出的预测分布","axt");
  var pdf=S("path",{d:"","class":"l1"},s1);
  var H2=176,T2=22,B2=38,lo=cmin*0.94,hi=cmax*1.03;function X2(s){return L+(s-0.2)/2.8*(W-L-R);}function Y2(v){return T2+(1-(v-lo)/(hi-lo))*(H2-T2-B2);}
  var s2=mkSvg($(".wc-b",host),W,H2,"平均 CRPS 随预测宽度 σ 的变化");
  [0.5,1,1.5,2,2.5,3].forEach(function(v){txt(s2,X2(v),H2-B2+18,String(v),"axt","middle");});
  txt(s2,L+(W-L-R)/2,H2-6,"σ：预测分布的宽度","axt","middle");txt(s2,L,T2-6,"平均 CRPS（越低越好）","axt");
  ln(s2,L,H2-B2,W-R,H2-B2,"grid");
  S("path",{d:CUR.map(function(p,j){return (j?"L":"M")+X2(p[0]).toFixed(1)+" "+Y2(p[1]).toFixed(1);}).join(""),"class":"l4"},s2);
  ln(s2,X2(1),T2,X2(1),H2-B2,"vline");txt(s2,X2(1)+5,T2+12,"σ = 真实误差：校准","lbl mut");
  var mk=S("circle",{cx:0,cy:0,r:6,"class":"mk"},s2),sl=$("#wc-s",host);
  function upd(){
    var d="";for(var j=0;j<=80;j++){var v=-4+j*0.1;d+=(j?"L":"M")+X(v).toFixed(1)+" "+Yd(Math.min(0.9,Math.exp(-v*v/(2*sg*sg))/(sg*Math.sqrt(2*Math.PI)))).toFixed(1);}
    pdf.setAttribute("d",d);
    var cr=crps(sg),ss=sg/rmse;mk.setAttribute("cx",X2(sg));mk.setAttribute("cy",Y2(cr));sl.value=sg;
    $(".wc-sv",host).textContent=sg.toFixed(2);
    var st=ss<0.85?"预测过度自信：分布太窄，真实值经常落在外面。":(ss>1.15?"预测太保守：分布太宽，给出的信息不够。":"校准良好：CRPS 在这附近最低。");
    $(".readout",host).innerHTML="σ = "+sg.toFixed(2)+"：平均 CRPS <b class=\"k\">"+cr.toFixed(3)+"</b>，spread-skill ≈ σ / RMSE = <b class=\"k\">"+ss.toFixed(2)+"</b>。"+st+" 如果只看均值误差，MAE 永远是 "+mae.toFixed(2)+"，完全看不出 σ 对不对。";
  }
  sl.addEventListener("input",function(){auto=false;sg=parseFloat(sl.value);upd();});
  upd();
  if(!RM){c.int(70,function(){if(!auto){return;}sg+=dir*0.02;if(sg>2.6){dir=-1;}if(sg<0.3){dir=1;}upd();});}
  return function(){c.clear();};
};

D.wair=function(host){
  var c=clock(),aware=false,sel=0,t=0;
  var W=480,H=300,ST={x:236,y:136,r:44},AP={x:410,y:196};
  var PATHS=[[[12,44],[130,70],[236,128],[336,176],[410,196]],[[20,282],[150,252],[280,222],[410,196]],[[468,18],[452,92],[424,156],[410,196]],[[12,176],[120,186],[262,204],[410,196]]];
  var TYPES=["B738","A320","B77W","E175"],CRZ=[13000,9000,15000,7000];
  host.innerHTML='<div class="ctl spread">'+segBtns("wa-m","天气条件",[["0","不加天气条件"],["1","加上雷达和风场条件"]],"0")+'<span class="mini" style="margin:0">点飞机切换</span></div><div class="chart"></div><div class="tokrow"></div><p class="readout" aria-live="polite"></p>';
  var svg=mkSvg($(".chart",host),W,H,"示意：终端区里的多架飞机、一个雷暴和预测的集合轨迹");
  S("circle",{cx:ST.x,cy:ST.y,r:ST.r,"class":"storm1"},svg);S("circle",{cx:ST.x+6,cy:ST.y-4,r:ST.r*0.62,"class":"storm2"},svg);S("circle",{cx:ST.x+9,cy:ST.y-6,r:ST.r*0.3,"class":"storm3"},svg);
  txt(svg,ST.x,ST.y+ST.r+16,"强对流（雷达回波）","axt","middle");
  S("rect",{x:AP.x-16,y:AP.y-3,width:32,height:6,rx:2,"class":"rwy",transform:"rotate(-20 "+AP.x+" "+AP.y+")"},svg);txt(svg,AP.x,AP.y+24,"机场","axt","middle");
  PATHS.forEach(function(p){S("polyline",{points:p.map(function(q){return q.join(",");}).join(" "),"class":"pathl"},svg);});
  var fanG=S("g",{},svg),ACS=[];
  PATHS.forEach(function(p,k){var g=S("g",{},svg);S("circle",{cx:0,cy:0,r:14,"class":"hitarea"},g);var tri=S("path",{d:"M0 -8 L6 7 L0 3 L-6 7 Z","class":"acft"},g);g.style.cursor="pointer";g.addEventListener("click",function(){sel=k;frame();});ACS.push({g:g,tri:tri});});
  var LENS=PATHS.map(function(p){var a=[0];for(var i=1;i<p.length;i++){a.push(a[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));}return a;});
  function at(k,f){var p=PATHS[k],Ls=LENS[k],d=f*Ls[Ls.length-1];for(var i=1;i<p.length;i++){if(d<=Ls[i]){var u=(d-Ls[i-1])/(Ls[i]-Ls[i-1]);return{x:p[i-1][0]+u*(p[i][0]-p[i-1][0]),y:p[i-1][1]+u*(p[i][1]-p[i-1][1]),dx:p[i][0]-p[i-1][0],dy:p[i][1]-p[i-1][1]};}}var n=p.length-1;return{x:p[n][0],y:p[n][1],dx:p[n][0]-p[n-1][0],dy:p[n][1]-p[n-1][1]};}
  function frac(k){return (t*0.6+k*0.23)%0.85;}
  function frame(){
    while(fanG.firstChild){fanG.removeChild(fanG.firstChild);}
    ACS.forEach(function(a,k){var q=at(k,frac(k)),ang=Math.atan2(q.dy,q.dx)*180/Math.PI+90;a.g.setAttribute("transform","translate("+q.x.toFixed(1)+" "+q.y.toFixed(1)+")");a.tri.setAttribute("class","acft"+(k===sel?" sel":""));a.tri.setAttribute("transform","rotate("+ang.toFixed(0)+")");});
    var q=at(sel,frac(sel)),hits=0,tot=0;
    for(var s=0;s<8;s++){
      var x=q.x,y=q.y,d="M"+x.toFixed(1)+" "+y.toFixed(1),hitAny=false,jit=(s-3.5)*0.07;
      for(var j=0;j<12;j++){
        var tx=AP.x-x,ty=AP.y-y,tn=Math.hypot(tx,ty);if(tn<10){break;}
        var dx=tx/tn,dy=ty/tn,an=jit+0.05*Math.sin(s*1.7+j),ca=Math.cos(an),sa=Math.sin(an),rx=dx*ca-dy*sa,ry=dx*sa+dy*ca;dx=rx;dy=ry;
        if(aware){var ox=x-ST.x,oy=y-ST.y,on=Math.hypot(ox,oy)||1;if(on<ST.r+34){var w=(ST.r+34-on)/(ST.r+34)*1.6;dx+=ox/on*w;dy+=oy/on*w;var nn=Math.hypot(dx,dy);dx/=nn;dy/=nn;}}
        x+=dx*13;y+=dy*13;d+=" L"+x.toFixed(1)+" "+y.toFixed(1);
        tot++;if(Math.hypot(x-ST.x,y-ST.y)<ST.r){hits++;hitAny=true;}
      }
      S("path",{d:d,"class":"fanl"+(hitAny?" in":"")},fanG);
    }
    var f=frac(sel)/0.85,alt=Math.round((CRZ[sel]*(1-f)+1500*f)/100)*100,gs=Math.round(290-110*f),trk=Math.round((Math.atan2(q.dx,-q.dy)*180/Math.PI+360)%360),vs=-Math.round((CRZ[sel]-1500)/9/50)*50,selAlt=Math.max(2000,Math.floor((alt-2500)/1000)*1000);
    $(".tokrow",host).innerHTML=[["飞机",TYPES[sel]+"（#"+(sel+1)+"）"],["纬度",(37.95-q.y*0.0012).toFixed(3)],["经度",(-122.65+q.x*0.0016).toFixed(3)],["高度",alt.toLocaleString("en-US")+" ft"],["地速",gs+" kt"],["航迹",trk+"°"],["垂直速率",vs+" fpm"],["选定高度（Mode S）",selAlt.toLocaleString("en-US")+" ft"]].map(function(p){return '<span><b>'+p[0]+'</b>'+p[1]+'</span>';}).join("");
    var pct=tot?Math.round(hits/tot*100):0;
    $(".readout",host).textContent=aware?"加上天气条件后，预测的集合轨迹绕开了强回波区（路径点落在回波里的比例 "+pct+"%）。上面这一行是这架飞机在模型里的 token。":"没有天气条件时，预测的集合轨迹直接穿过雷暴（路径点落在强回波里的比例 "+pct+"%），而真实航班会绕飞。上面这一行是这架飞机在模型里的 token。";
  }
  onSeg($("#wa-m",host),function(v){aware=v==="1";frame();});
  frame();
  if(!RM){c.int(60,function(){t+=0.002;frame();});}
  return function(){c.clear();};
};

function projectDiag(cfg){return function(host){
  var c=clock(),C=2*Math.PI*54,ids=cfg.checks.map(function(x){return x[0];});
  host.innerHTML='<div class="ms">'+cfg.ms.map(function(m,k){return '<button type="button" class="msb" data-k="'+k+'"><span class="wr-n">里程碑 '+(k+1)+'</span><b>'+m[0]+'</b></button>';}).join("")+'</div><div class="lcard ms-d" aria-live="polite"></div>'+(cfg.extra||"")+
    '<div class="kit"><svg class="ring" viewBox="0 0 132 132" role="img" aria-label="完成度"><circle class="rg-bg" cx="66" cy="66" r="54"></circle><circle class="rg-fg" cx="66" cy="66" r="54" transform="rotate(-90 66 66)" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+C.toFixed(1)+'"></circle><text class="rg-t" x="66" y="70"></text><text class="rg-s" x="66" y="88">完成度</text></svg>'+
    '<div class="kgroup"><h4>'+cfg.checkTitle+'</h4>'+cfg.checks.map(function(it){return '<label class="kitem" for="kit-'+it[0]+'"><input type="checkbox" id="kit-'+it[0]+'" data-k="'+it[0]+'"'+(state.kit.indexOf(it[0])>=0?" checked":"")+'><span>'+it[1]+'</span></label>';}).join("")+'</div></div>'+
    (cfg.risk?'<p class="mini" style="margin:0">'+cfg.risk+'</p>':'');
  var bs=$$(".msb",host),dd=$(".ms-d",host);
  function show(k){bs.forEach(function(b,j){b.classList.toggle("on",j===k);});dd.innerHTML='<div class="lc-h"><b>里程碑 '+(k+1)+'：'+cfg.ms[k][0]+'</b></div><div>'+cfg.ms[k][1]+'</div>';}
  host.addEventListener("click",function(e){var b=e.target.closest(".msb");if(b){show(parseInt(b.getAttribute("data-k"),10));}});
  function upd(){var n=ids.filter(function(k){return state.kit.indexOf(k)>=0;}).length;$(".rg-fg",host).setAttribute("stroke-dashoffset",(C*(1-n/ids.length)).toFixed(1));$(".rg-t",host).textContent=n+"/"+ids.length;}
  host.addEventListener("change",function(e){var cb=e.target;if(!cb||cb.type!=="checkbox"){return;}var k=cb.getAttribute("data-k");if(cb.checked){if(state.kit.indexOf(k)<0){state.kit.push(k);}}else{state.kit=state.kit.filter(function(x){return x!==k;});}save();upd();});
  show(0);$(".rg-t",host).textContent="0/"+ids.length;if(RM){upd();}else{c.out(150,upd);}
  return function(){c.clear();};
};}

D.wproj=projectDiag({
  ms:[["数据集和基线","选一个终端区（SF Bay 能直接和 FlowATC、V2TATC 对比），用 traffic 清洗 ADS-B，对齐 MRMS 雷达和 HRRR 风场，做成带版本号的数据集。基线：匀速外推、LSTM、flow matching。指标：minADE@20、CRPS、spread-skill、OpenAP 违规率、失去间隔率。动手前先确认 OpenSky 的使用许可。"],
      ["条件和配对测试","加入天气条件和意图代理（Mode S 选定高度、要求到达时间或跑道）。对流天和晴天分开评估。做 What-If 配对测试：同样的历史，换一个选定高度或雷暴位置，检查输出是否朝正确的方向变化。"],
      ["RL 后训练和闭环","用 Flow-GRPO 或 SMART-R1 式的 SFT → RFT → SFT 做后训练。reward 分开计算：CRPS 或 energy score、OpenAP 性能约束、间隔真实性（匹配真实的失去间隔率，而不是越少越好）、强回波区内路径占比和真实一致、spread-skill 接近 1。在 BlueSky 里闭环回放。"]],
  checkTitle:"项目清单",
  checks:[["w-c1","带版本号的数据集（ADS-B + MRMS / HRRR）"],["w-c2","三条基线和五项指标"],["w-c3","天气和意图条件"],["w-c4","What-If 配对测试"],["w-c5","分开计算的可验证 reward"],["w-c6","Flow-GRPO 或 SMART-R1 式 RL 后训练"],["w-c7","BlueSky 闭环回放"],["w-c8","公开的 write-up"]],
  risk:"风险：OpenSky 的使用许可；MRMS 存档能往回追多久；没有真实的管制指令。全程只用公开数据。"
});

/* ---------- algorithm atlas: mechanism diagrams ---------- */
D.akl=function(host){
  var c=clock(),mode="fwd",t=RM?1:0;
  function N(x,m,s){return Math.exp(-(x-m)*(x-m)/(2*s*s))/(s*Math.sqrt(2*Math.PI));}
  function p(x){return 0.62*N(x,2,0.55)+0.38*N(x,-2,0.55);}
  var FW={m:0.62*2+0.38*-2},v2=0.55*0.55+4;FW.s=Math.sqrt(v2-FW.m*FW.m);
  var RV={m:0,s:1,kl:1e9},xs=[],x,i;for(x=-6;x<=6;x+=0.04){xs.push(x);}
  for(var mu=-3.5;mu<=3.5;mu+=0.05){for(var sg=0.2;sg<=2.6;sg+=0.04){var kl=0;for(i=0;i<xs.length;i++){var q=N(xs[i],mu,sg);if(q>1e-12){kl+=q*(Math.log(q)-Math.log(p(xs[i])+1e-300))*0.04;}}if(kl<RV.kl){RV={m:mu,s:sg,kl:kl};}}}
  host.innerHTML='<div class="ctl">'+segBtns("ak-m","用哪个方向的 KL",[["fwd","正向 KL(老师‖学生)：SFT、离线蒸馏"],["rev","反向 KL(学生‖老师)：在线蒸馏、RL 的 KL 项"]],"fwd")+'</div><div class="chart"></div><p class="readout" aria-live="polite"></p>';
  var W=480,H=220,L=20,R=20,T=24,B=30;function X(v){return L+(v+5)/10*(W-L-R);}function Y(v){return T+(1-v/0.62)*(H-T-B);}
  var svg=mkSvg($(".chart",host),W,H,"老师是双峰分布，学生只能是单峰高斯：两种 KL 方向拟合出的学生");
  var a="M"+X(-5)+" "+Y(0);for(x=-5;x<=5.001;x+=0.05){a+="L"+X(x).toFixed(1)+" "+Y(p(x)).toFixed(1);}a+="L"+X(5)+" "+Y(0)+"Z";
  S("path",{d:a,"class":"hist"},svg);ln(svg,L,Y(0),W-R,Y(0),"grid");
  txt(svg,X(2),Y(p(2))-8,"老师的大峰","lbl mut","middle");txt(svg,X(-2),Y(p(-2))-8,"老师的小峰","lbl mut","middle");
  var qp=S("path",{d:"","class":"l1"},svg),gap=txt(svg,X(0),Y(0)-8,"","lbl bad","middle");
  txt(svg,L,14,"灰色：老师（两个峰）；彩线：学生（只能是一个高斯）","axt");
  function upd(){
    var tg=mode==="fwd"?FW:RV,e=1-Math.pow(1-t,3),m=0+(tg.m-0)*e,s=2.6+(tg.s-2.6)*e,d="";
    for(x=-5;x<=5.001;x+=0.05){d+=(d?"L":"M")+X(x).toFixed(1)+" "+Y(Math.min(0.62,N(x,m,s))).toFixed(1);}
    qp.setAttribute("d",d);qp.setAttribute("class",mode==="fwd"?"l1":"l3");
    gap.textContent=mode==="fwd"&&t>0.8?"学生把概率放在老师几乎为 0 的地方":"";
    $(".readout",host).textContent=mode==="fwd"?"正向 KL 等于在老师的样本上最大化学生的似然（SFT、离线蒸馏就是这样）。学生必须覆盖老师的每个峰，表达能力不够时只好摊开，把概率放到两峰之间老师根本不会说的地方（mean-seeking）。拟合结果：均值 "+FW.m.toFixed(2)+"，宽度 "+FW.s.toFixed(2)+"。":"反向 KL 是在学生自己的样本上计算，惩罚的是“学生说了老师认为不可能的话”。学生锁定一个峰、很尖锐（mode-seeking），代价是丢掉另一个峰，多样性下降。在线蒸馏逐 token 的奖励就是 −(log π学生 − log π老师)。拟合结果：均值 "+RV.m.toFixed(2)+"，宽度 "+RV.s.toFixed(2)+"。";
  }
  onSeg($("#ak-m",host),function(v){mode=v;t=RM?1:0;upd();});
  upd();if(!RM){c.int(40,function(){if(t<1){t=Math.min(1,t+0.025);upd();}});}
  return function(){c.clear();};
};

D.adense=function(host){
  var c=clock(),mode="rl",cur=RM?10:-1;
  var T=["12×15","=","12×10","+","12×5","=","120","+","50","=","170"],K=[0.05,0.02,0.08,0.03,0.04,0.02,0.05,0.04,2.6,0.03,0.07];
  host.innerHTML='<div class="mini">题目：12 × 15 = ?　学生自己写出的回答（第 9 个 token 算错了：12 × 5 应该是 60）</div>'+
    '<div class="ctl">'+segBtns("ad-m","信号来源",[["rl","RL：整条回答结尾一个 reward"],["opd","在线蒸馏：老师给每个 token 打分"]],"rl")+'</div>'+
    '<div class="toks">'+T.map(function(s,k){return '<div class="tok"><div class="b"><i style="height:0"></i></div><code>'+s+'</code></div>';}).join("")+'</div>'+
    '<div class="gates"><div class="gate"><div class="gname">每条回答得到几个训练信号</div><div class="meterbar"><i class="acc ad-n"></i></div><b class="k ad-v"></b></div></div>'+
    '<p class="readout" aria-live="polite"></p>';
  var bars=$$(".tok .b i",host),codes=$$(".tok code",host);
  function upd(){
    bars.forEach(function(b,k){var on=k<=cur;var h=mode==="rl"?(cur>=T.length-1?60:0):(on?Math.max(6,K[k]/2.6*100):0);b.style.height=h+"%";b.style.background=mode==="rl"?"var(--boss)":(K[k]>1?"var(--boss)":"var(--k-dist)");});
    codes.forEach(function(e,k){e.classList.toggle("cur",k===cur);});
    $(".ad-n",host).style.width=(mode==="rl"?1/T.length*100:100)+"%";$(".ad-v",host).textContent=mode==="rl"?"1":String(T.length);
    $(".readout",host).textContent=mode==="rl"?"最终答案 170 是错的（应为 180），reward = 0。整条回答的 11 个 token 被一起压低，包括前面算对的 8 步。要靠大量采样，才能平均出到底是哪一步错了。":"老师在学生自己写出的每个位置打分（逐 token 的反向 KL）。只有“50”这一步被重罚；后面的“= 170”在“120 + 50”之后是对的，几乎不受罚。信号是逐 token 的，同样的采样量能学到的东西多得多；前提是你有一个更强的老师。";
  }
  onSeg($("#ad-m",host),function(v){mode=v;cur=RM?T.length-1:-1;upd();});
  upd();if(!RM){var hold=0;c.int(260,function(){if(cur<T.length-1){cur++;upd();}else{hold++;if(hold>14){hold=0;cur=-1;upd();}}});}
  return function(){c.clear();};
};

D.adpo=function(host){
  var c=clock(),k=0,auto=!RM,mode="dpo";
  var ST=[["目标","max<sub>π</sub> E[ r(x,y) ] − β·KL( π ‖ π<sub>ref</sub> )","RLHF 的目标：拿高 reward，同时别离参考模型太远。PPO 用采样加 critic 直接优化它。"],
    ["闭式解","π*(y|x) = π<sub>ref</sub>(y|x) · exp( r(x,y) / β ) / Z(x)","这个目标有闭式最优解：参考模型乘上 exp(reward / β) 再归一化。Z(x) 要对所有可能的回答求和，算不出来。"],
    ["反解出 reward","r(x,y) = β·log( π*(y|x) / π<sub>ref</sub>(y|x) ) + β·log Z(x)","反过来，reward 可以写成策略和参考模型的对数概率比：语言模型本身就是一个隐式的 reward model。"],
    ["代入 Bradley-Terry","L = −log σ( β·log π(y<sub>w</sub>)/π<sub>ref</sub>(y<sub>w</sub>) − β·log π(y<sub>l</sub>)/π<sub>ref</sub>(y<sub>l</sub>) )","Bradley-Terry 只看两个回答的 reward 之差，算不出来的 Z(x) 正好抵消。剩下一个分类 loss：不用采样，不用 reward model，也不用 critic。代价是只在固定的偏好对上学，这些回答不是当前策略生成的（离线）。"]];
  host.innerHTML='<div class="deriv">'+ST.map(function(s,j){return '<div class="dv" data-k="'+j+'"><span class="dn">'+(j+1)+' · '+s[0]+'</span>'+s[1]+'</div>';}).join("")+'</div><p class="readout ad-r" aria-live="polite"></p>'+
    '<div class="ctl">'+segBtns("dp-m","训练方式",[["dpo","DPO"],["rpo","DPO 加 chosen 上的 SFT 项"]],"dpo")+'</div><div class="chart"></div><p class="readout ad-r2" aria-live="polite"></p>';
  var dvs=$$(".dv",host);
  function show(j){k=j;dvs.forEach(function(d,i){d.classList.toggle("on",i===j);});$(".ad-r",host).textContent=ST[j][2];}
  host.addEventListener("click",function(e){var d=e.target.closest(".dv");if(d){auto=false;show(parseInt(d.getAttribute("data-k"),10));}});
  var W=480,H=200,L=44,R=86,Tt=16,B=30;function X(v){return L+v/100*(W-L-R);}function Y(v){return Tt+(1-(v+30)/60)*(H-Tt-B);}
  var svg=mkSvg($(".chart",host),W,H,"示意：训练中 chosen、rejected 的对数概率和二者之差");
  [-30,-15,0,15,30].forEach(function(v){ln(svg,L,Y(v),W-R,Y(v),"grid");txt(svg,L-6,Y(v)+4,(v>0?"+":"")+v,"axt","end");});
  txt(svg,L+(W-L-R)/2,H-6,"训练步数","axt","middle");txt(svg,L,10,"相对初始的 log 概率变化","axt");
  var pc=S("path",{d:"","class":"l4"},svg),pr=S("path",{d:"","class":"l2"},svg),pm=S("path",{d:"","class":"l1 dash"},svg);
  var lc=txt(svg,W-R+4,0,"chosen","lbl ok"),lr=txt(svg,W-R+4,0,"rejected","lbl amb"),lm=txt(svg,W-R+4,0,"差值","lbl acc");
  function fc(s){return mode==="dpo"?-6*(1-Math.exp(-s/35)):3*(1-Math.exp(-s/35));}function fr(s){return -26*(1-Math.exp(-s/30));}function fm(s){return fc(s)-fr(s);}
  function draw(){pc.setAttribute("d",pathOf(fc,0,100,60,X,Y));pr.setAttribute("d",pathOf(fr,0,100,60,X,Y));pm.setAttribute("d",pathOf(fm,0,100,60,X,Y));
    lc.setAttribute("y",Y(fc(100))+4);lr.setAttribute("y",Y(fr(100))+4);lm.setAttribute("y",Y(fm(100))+4);
    $(".ad-r2",host).textContent=mode==="dpo"?"DPO 只要求差值变大。常见的情况是 chosen 的概率也在下降，只是 rejected 降得更快；概率被挪到了两边都没出现过的回答上（likelihood displacement）。":"在 chosen 上加一项 SFT（负对数似然），chosen 的概率就不再下降。Llama 3 的 DPO 阶段和推理任务上的迭代 DPO 都这样做。";}
  onSeg($("#dp-m",host),function(v){mode=v;draw();});
  show(0);draw();if(!RM){c.int(4200,function(){if(auto){show((k+1)%ST.length);}});}
  return function(){c.clear();};
};

D.aprm=function(host){
  var mode="orm";
  var Q="一件商品先涨价 20%，再降价 20%，最后是原价的百分之多少？";
  var STP=[["设原价为 100",0.97,1],["涨价 20%：100 × 1.2 = 120",0.95,1],["降价 20%：120 − 20 = 100",0.12,0],["所以最后的价格是 100",0.31,0],["答案：原价的 100%",0.08,0]];
  host.innerHTML='<div class="mini">题目：'+Q+'（正确答案 96%）</div><div class="ctl">'+segBtns("ap-m","打分方式",[["orm","ORM：只给最终答案打分"],["prm","PRM：逐步打分"],["gen","生成式评委：先写理由再判"]],"orm")+'</div>'+
    '<div class="schain">'+STP.map(function(s,k){return '<div class="stepc'+(k===2?' badstep':'')+'"><span class="sn">S'+(k+1)+'</span><span>'+s[0]+'</span><span class="sb"><i style="width:0"></i></span><span class="sv2"></span></div>';}).join("")+'</div>'+
    '<div class="lcard ap-g" hidden><div class="lc-h"><b>评委的输出</b></div><div class="k" style="white-space:pre-wrap">第 3 步有错：降价 20% 应该是 120 × 0.8 = 96，而不是减去 20。\n后面的步骤都建立在这个错误上。正确答案是 96%。\n判定：错误。</div></div>'+
    '<p class="readout" aria-live="polite"></p>';
  function upd(){
    $$(".stepc",host).forEach(function(r,k){var i=$(".sb i",r),v=$(".sv2",r),sc=null;
      if(mode==="orm"){sc=k===STP.length-1?0:null;}else if(mode==="prm"){sc=STP[k][1];}
      i.style.width=sc===null?"0":Math.max(3,sc*100)+"%";i.style.background=sc===null?"transparent":(sc>0.5?"var(--good)":"var(--boss)");v.textContent=sc===null?"—":sc.toFixed(2);});
    $(".ap-g",host).hidden=mode!=="gen";
    $(".readout",host).textContent={orm:"ORM（或 0/1 的答案检查器）整条推理只给一个分数。做 RL reward 时，模型不知道错在哪一步；做 best-of-n 重排时，过程错但碰巧答对的回答也会被选中。",prm:"PRM 给每一步打分：错误在第 3 步就被定位，后面建立在错误上的步骤分数也低。代价是要逐步标注（PRM800K 有约 80 万个步骤级标签），而且 PRM 自己也会被 hack。",gen:"生成式评委先写出理由再下结论：可以用更多推理换更准的判断，也方便审计；代价是成本高，而且同样可能被骗（见 M8 的 One Token to Fool）。"}[mode];
  }
  onSeg($("#ap-m",host),function(v){mode=v;upd();});
  upd();
};

function X_(id){return "https://arxiv.org/abs/"+id;}
var ALGO={
  reinforce:{n:"REINFORCE / ReMax",yr:"1992",y:"REINFORCE 1992（Williams）；ReMax 2023（港中大深圳）",on:1,rm:1,
    p:"最基础的策略梯度：采样，按 reward 加权提高对数概率。",
    h:"梯度 = (R − b)·∇log π(y|x)，b 是降方差用的基线。ReMax 把基线设成贪心解码那条回答的 reward。",
    num:"ReMax 在 7B 上比 PPO 少用 46% 的 GPU 显存。",
    pit:"方差大；基线选得不好，梯度就很噪。",
    f:"∇J = E[ (R − b) · ∇log π<sub>θ</sub>(y|x) ]",l:[["ReMax",X_("2310.10505")]]},
  ppo:{n:"PPO（RLHF）",yr:"2017",y:"PPO 2017；RLHF-PPO 2022（OpenAI InstructGPT）",on:1,rm:1,ref:1,critic:1,
    p:"策略梯度一步走太大会崩；PPO 用 clip 做了一个简单的信任域。",
    h:"按 token 算重要性比率 r = π/π_old，取 min(r·A, clip(r, 1±ε)·A)；优势来自 critic 加 GAE。RLHF 版本把每个 token 对参考模型的 KL 惩罚并进 reward。",
    who:"InstructGPT；Tülu 3 的 RLVR 阶段；字节 Seed 的 VAPO 仍然保留 critic。",
    num:"InstructGPT：1.3B 模型的回答比 175B GPT-3 更受偏好。",
    pit:"四个模型同时在显存里；长 CoT 上 critic 容易出偏差（VC-PPO、VAPO 专门修这个）。",
    f:"min( r<sub>t</sub>·Â<sub>t</sub> , clip(r<sub>t</sub>, 1−ε, 1+ε)·Â<sub>t</sub> )",l:[["PPO",X_("1707.06347")],["InstructGPT",X_("2203.02155")]]},
  vapo:{n:"VC-PPO / VAPO",yr:"2025",y:"2025 · 字节 Seed",on:1,rm:1,critic:1,
    p:"不去掉 critic，而是把它修好：长 CoT 上 critic 的偏差是 PPO 不稳的根源。",
    h:"先预训练 value 模型；策略和 value 用解耦的 GAE 参数；按回答长度自适应调整 GAE。",
    who:"Seed1.5-Thinking。",num:"Qwen2.5-32B 上 AIME24 60.4，比 DAPO 高 10 分以上；Seed 的 150B MoE 上 VAPO 79%，DAPO 73%。",
    pit:"critic 的工程复杂度又回来了。",l:[["VC-PPO",X_("2503.01491")],["VAPO",X_("2504.05118")]]},
  rloo:{n:"RLOO",yr:"2024",y:"2024 · Cohere",on:1,rm:1,ref:1,
    p:"PPO 对 LLM 太重。整条回答其实可以当成一个动作。",
    h:"每题采 k 个回答，基线用其他 k − 1 个的平均 reward（留一法）；纯 REINFORCE，不要 critic，KL 惩罚并进 reward。",
    who:"TRL、OpenRLHF、verl 等五个框架都有；还没有大模型技术报告说用了它。",
    num:"论文里 REINFORCE 类方法的胜率比 PPO 高 3.2–20.3 个百分点。",
    pit:"k 小的时候方差大。",
    f:"Â<sub>i</sub> = R<sub>i</sub> − ( Σ<sub>j≠i</sub> R<sub>j</sub> ) / (k − 1)",l:[["RLOO",X_("2402.14740")]]},
  rpp:{n:"REINFORCE++",yr:"2025",y:"2025 · OpenRLHF",on:1,rm:1,ref:1,
    p:"不要 critic，也不按 prompt 分组：用整个 batch 当基线。",
    h:"优势在整个 batch 上统一归一化；配合 PPO 式 clip 和每个 token 的 KL 惩罚。",
    who:"五个开源框架有实现；还没有大模型技术报告说用了它。",
    pit:"还没有在前沿规模上被证明。",
    f:"Â = ( R − mean<sub>batch</sub> ) / std<sub>batch</sub>",l:[["REINFORCE++",X_("2501.03262")]]},
  grpo:{n:"GRPO",yr:"2024",y:"2024 · DeepSeek（DeepSeekMath）",on:1,rm:1,ref:1,
    p:"去掉 critic：同一题采一组回答，用组内平均当基线。",
    h:"Â = (R − 组内均值) / 组内标准差；PPO 式 clip；k3 估计的 KL 直接加进 loss；每条回答内按长度平均。",
    who:"DeepSeek-R1、V3.2、V4 的专家模型；Qwen3；GLM-5；Nemotron 3 Ultra。2026 年开源大模型 RL 的默认骨架，但多数会去掉 KL、加 clip-higher。",
    num:"Qwen3-235B 的 AIME24 在 170 步 RL 内从 70.1 到 85.1。",
    pit:"按长度平均带来长度偏差，除以标准差带来难度偏差；MoE 上按 token 的比率噪声大。",
    f:"Â<sub>i</sub> = ( R<sub>i</sub> − mean(R) ) / std(R)",l:[["DeepSeekMath",X_("2402.03300")],["DeepSeek-R1",X_("2501.12948")]]},
  drgrpo:{n:"Dr. GRPO",yr:"2025",y:"2025 · Sea AI Lab",on:1,rm:1,ref:1,
    p:"GRPO 的两个归一化有偏：错的长回答受罚更轻，回答越写越长；除以标准差会偏向太难或太简单的题。",
    h:"去掉 1/|o| 和标准差，loss 改成除以一个常数。",
    who:"美团 LongCat；Olmo 3 和 DeepSeek-V3.2 也去掉了标准差。",
    num:"从 7B base 训到 AIME24 43.3%。",
    pit:"很多开源 PPO 实现里也有同样的长度偏差，不只是 GRPO。",
    f:"Â<sub>i</sub> = R<sub>i</sub> − mean(R)，loss 除以常数",l:[["Dr. GRPO",X_("2503.20783")]]},
  dapo:{n:"DAPO",yr:"2025",y:"2025 · 字节 Seed、清华 AIR",on:1,rm:1,
    p:"长 CoT 的 RL 里 entropy 塌缩、很多组没有梯度、长回答的梯度被稀释、截断带来 reward 噪声。",
    h:"clip-higher（上界 0.28）；动态采样（丢掉全对或全错的组）；按 token 平均；超长回答软惩罚；去掉 KL。",
    who:"GLM-4.5 和 GLM-5、MiniMax-M1、Olmo 3、LongCat 都用了其中的技巧。",
    num:"Qwen2.5-32B 上 AIME24 50 分，同底座的 DeepSeek-R1-Zero 是 47 分，只用了一半训练步数。",
    pit:"Meta 的 ScaleRL 发现它的渐近上限比 CISPO、GSPO 低。",
    f:"clip( r, 1 − 0.2, 1 + 0.28 )；只保留 0 &lt; 答对个数 &lt; G 的组",l:[["DAPO",X_("2503.14476")],["ScaleRL",X_("2510.13786")]]},
  gspo:{n:"GSPO",yr:"2025",y:"2025 · Qwen",on:1,rm:1,
    p:"reward 给的是整条回答，按 token 的重要性比率噪声大；MoE 的路由一变就更不稳。",
    h:"比率在整条回答上算，再按长度开方：(π(y)/π_old(y))<sup>1/|y|</sup>；整条回答一起 clip，范围很窄（约 3e-4）。",
    who:"后期的 Qwen3；美团 LongCat；七个主流 RL 框架都支持。",
    num:"Qwen3-30B-A3B 上每次更新约有 10% 的专家路由发生变化，按 token 的比率因此很吵。",
    pit:"信用分配更粗：一条回答里的所有 token 共用一个比率。",
    f:"s<sub>i</sub> = ( π<sub>θ</sub>(y<sub>i</sub>) / π<sub>old</sub>(y<sub>i</sub>) )<sup>1/|y<sub>i</sub>|</sup>",l:[["GSPO",X_("2507.18071")]]},
  cispo:{n:"CISPO",yr:"2025",y:"2025 · MiniMax（M1）",on:1,rm:1,
    p:"PPO 的 clip 会把低概率的“转折”token（However、Wait 这类）的梯度直接丢掉，伤害长推理。",
    h:"不 clip 更新，只 clip 重要性权重，并停止它的梯度：sg(clip(r))·Â·log π。所有 token 都保留梯度。",
    who:"MiniMax-M1、M2；Meta 的 ScaleRL 配方。",
    num:"比 DAPO 快约 2 倍；MiniMax-M1 整个 RL 阶段花了约 53.5 万美元。",
    pit:"更新本身没有信任域，步长要靠别的手段控制。",
    f:"sg( clip(r<sub>t</sub>, 1−ε<sub>low</sub>, 1+ε<sub>high</sub>) ) · Â · log π<sub>θ</sub>(o<sub>t</sub>)",l:[["MiniMax-M1",X_("2506.13585")],["ScaleRL",X_("2510.13786")]]},
  sapo:{n:"SAPO",yr:"2025",y:"2025 · Qwen",on:1,rm:1,
    p:"硬 clip 在边界上一刀切，梯度不连续。",
    h:"用 sigmoid 软门控代替硬 clip，负优势用比正优势更高的温度。",
    who:"Qwen3-VL。",pit:"还没有 Qwen 以外的大模型报告使用。",l:[["SAPO",X_("2511.20347")]]},
  kimi:{n:"Kimi 的 RL 目标",yr:"2025",y:"2025–26 · Moonshot（K2、K2.5、K3）",on:1,rm:1,pol:"在线，支持部分 rollout",
    p:"长 rollout 的 agent RL 里，策略漂移和训推不一致都更严重。",
    h:"K2：用 (r − r̄ − τ·log(π/π_old))² 的平方损失，正则项写在里面。K2.5、K3：log 比值超出 [α, β] 的 token 直接屏蔽梯度，不管优势正负。",
    who:"Kimi K2、K2.5、K3。",pit:"公开的细节有限，复现主要靠技术报告里的公式。",
    f:"K2：( r − r̄ − τ·log( π<sub>θ</sub> / π<sub>old</sub> ) )²",l:[["Kimi K2",X_("2507.20534")],["Kimi K2.5",X_("2602.02276")],["Kimi K3",X_("2607.24653")]]},
  mismatch:{n:"训推不一致修正",yr:"2025",y:"2025 · TIS（Yao et al.）、IcePop / MIS（蚂蚁 Ling）",on:1,rm:1,
    p:"rollout 用 vLLM 或 SGLang，训练用另一套 kernel；同一条回答，两边算出的概率不一样，RL 悄悄变成 off-policy。",
    h:"TIS：乘上截断的权重 min(π<sub>训练</sub>/π<sub>推理</sub>, C)。MIS、IcePop：两边概率差太多的 token 直接置零。根上的修法是统一数值：FP32 的 LM head、FP16，或者训练和推理都用量化。",
    who:"TIS：Olmo 3、TRL 默认。IcePop：Ring-1T、GLM-5。MIS：Nemotron 3 Ultra。FP32 head：MiniMax-M1。",
    num:"ScaleRL：LM head 改用 FP32，渐近性能从 0.52 提到 0.61。",
    pit:"只能缓解；MoE 上还要固定路由（DeepSeek-V3.2 保留 rollout 时的路由和采样 mask）。I4 有这个问题的示意图。",
    f:"w<sub>t</sub> = min( π<sub>train</sub>(o<sub>t</sub>) / π<sub>infer</sub>(o<sub>t</sub>) , C )",l:[["verl rollout correction",'https://verl.readthedocs.io/en/latest/algo/rollout_corr_math.html'],["IcePop",X_("2510.18855")],["FP16",X_("2510.26788")]]},
  entropy:{n:"Entropy 控制",yr:"2025",y:"2025 · Clip-Cov / KL-Cov（上海 AI Lab）；ProRL（NVIDIA）",on:1,rm:1,ref:1,
    p:"RL 训着训着 entropy 掉到底，模型不再探索，性能到顶。",
    h:"Clip-Cov、KL-Cov：对 log 概率和优势协方差最大的少数 token 做 clip 或 KL 惩罚。ProRL：保留 KL，定期把参考模型重置成当前策略，任务尽量多样，训到 2000 步以上。",
    num:"经验律 R = −a·e<sup>H</sup> + b：entropy 用完，性能就到顶。ProRL 的 1.5B 模型数学比 R1-1.5B 高 14.7%。",
    pit:"多出几个超参；参考模型重置是启发式的。",l:[["Clip-Cov / KL-Cov",X_("2505.22617")],["ProRL",X_("2505.24864")]]},
  async:{n:"异步 RL",yr:"2025",y:"2025 · AReaL（清华、蚂蚁）、PipelineRL",on:1,rm:1,pol:"有界陈旧：允许用几步之前的策略采样",
    p:"同步 RL 里生成和训练轮流等待，GPU 大量空闲。",
    h:"生成和训练同时进行。AReaL 用解耦 PPO 区分行为策略和近端策略；PipelineRL 在生成过程中直接换上新权重。",
    who:"蚂蚁 Ring、Ling 用 AReaL；Meta 的 ScaleRL 用 PipelineRL 式的异步。",
    num:"训练提速约 2.77 倍（AReaL）和约 2 倍（PipelineRL）。",
    pit:"陈旧度越大越 off-policy，需要重要性修正。I4 有同步和异步的对比图。",l:[["AReaL",X_("2505.24298")],["PipelineRL",X_("2509.19128")]]},
  dpo:{n:"DPO",yr:"2023",y:"2023 · Stanford",ref:1,
    p:"PPO 太复杂：要采样、要 reward model、要 critic。",
    h:"把 RLHF 目标的闭式解代入 Bradley-Terry，得到只看偏好对的分类 loss（推导见 A2 的第一张图）。",
    who:"Tülu 3（长度归一化的 DPO）；Olmo 3（Delta Learning）；Llama 4 用“轻量 DPO”收尾。",
    num:"Tülu 3 的对比：长度归一化 DPO 平均 57.3，PPO 55.5。但 Xu et al. 2024 里调好的 PPO 在各任务上都赢 DPO（CodeContest 10@1k：16.4% → 22.4%）。",
    pit:"离线：不探索，可能把概率推给没见过的回答；效果取决于偏好数据离当前策略有多近。",
    f:"−log σ( β·[ log π(y<sub>w</sub>)/π<sub>ref</sub>(y<sub>w</sub>) − log π(y<sub>l</sub>)/π<sub>ref</sub>(y<sub>l</sub>) ] )",l:[["DPO",X_("2305.18290")],["Is DPO Superior to PPO?",X_("2404.10719")],["Tülu 3",X_("2411.15124")]]},
  ipo:{n:"IPO",yr:"2023",y:"2023 · Google DeepMind",ref:1,
    p:"偏好接近确定时，DPO 会把 margin 推向无穷，过拟合。",
    h:"把 logistic loss 换成对 margin 的平方回归，margin 有一个有限的目标值。",
    pit:"主要停留在研究阶段。",
    f:"( margin − 1/(2τ) )²",l:[["IPO",X_("2310.12036")]]},
  kto:{n:"KTO",yr:"2024",y:"2024 · Stanford、Contextual AI",ref:1,
    p:"成对的偏好数据难收集，单条的“好 / 不好”标签容易得多。",
    h:"借用前景理论的价值函数：对单条回答按好或坏分别算效用，参考点用 KL 估计。",
    num:"1B 到 30B 上追平 DPO。",pit:"参考点估计得不好会影响稳定性。",l:[["KTO",X_("2402.01306")]]},
  orpo:{n:"ORPO",yr:"2024",y:"2024 · KAIST",
    p:"把 SFT 和偏好对齐合成一步，也不要参考模型。",
    h:"在 chosen 上做 NLL，再加一项 odds ratio 的对比损失。",
    num:"AlpacaEval 2.0 上 12.20%。",pit:"SFT 和偏好之间的权衡全压在一个系数 λ 上。",
    f:"NLL(y<sub>w</sub>) − λ·log σ( log odds(y<sub>w</sub>) − log odds(y<sub>l</sub>) )",l:[["ORPO",X_("2403.07691")]]},
  simpo:{n:"SimPO",yr:"2024",y:"2024 · Princeton",
    p:"DPO 的隐式 reward 和生成时实际用的平均对数概率不一致，还要一个参考模型。",
    h:"直接用长度平均的对数概率当 reward，加一个 margin γ，去掉参考模型。",
    num:"AlpacaEval 2 上比 DPO 高 6.4 分。",pit:"Tülu 3 里输给了长度归一化的 DPO；γ 和 β 要调。",
    f:"−log σ( β·avg log π(y<sub>w</sub>) − β·avg log π(y<sub>l</sub>) − γ )",l:[["SimPO",X_("2405.14734")]]},
  odpo:{n:"Online / 迭代 DPO",yr:"2024",y:"2024 · OAIF（Google DeepMind）、RLHF Workflow 等",on:1,rm:1,ref:1,
    p:"DPO 离线、不探索。",
    h:"每轮用当前策略采样新回答，让 RM 或 LLM 评委标出偏好对，再做 DPO。",
    num:"OAIF 在实验里同时超过离线 DPO 和 RLHF。",pit:"评委的偏好会被一起学进去。",l:[["OAIF",X_("2402.04792")],["RLHF Workflow",X_("2405.07863")]]},
  sppo:{n:"SPPO / Nash 学习",yr:"2024",y:"2023 · DeepMind（NLHF）；2024 · UCLA（SPPO）",on:1,rm:1,ref:1,
    p:"Bradley-Terry 假设偏好可以传递，现实中不一定。",
    h:"直接学一个成对偏好模型，求这个博弈的纳什均衡；SPPO 用自我对弈迭代逼近。",
    num:"SPPO 的 AlpacaEval 2 长度控制胜率 28.53%。",pit:"主要停留在研究阶段。",l:[["NLHF",X_("2312.00886")],["SPPO",X_("2405.00675")]]},
  sftkd:{n:"离线蒸馏",yr:"2016",y:"SeqKD 2016（Harvard）；DeepSeek-R1 的蒸馏 2025",teacher:1,
    p:"把大模型的能力便宜地搬到小模型上，只需要老师的输出文本（黑盒 API 也行）。",
    h:"让老师生成回答，学生在这些回答上做 SFT。等价于最小化正向 KL(老师‖学生)。",
    who:"DeepSeek-R1 用约 80 万条 R1 样本蒸馏出 Qwen 和 Llama 小模型；Qwen3 小模型的第一阶段。",
    num:"R1-Distill-Qwen-32B 在 AIME24 上 72.6；同一个底座直接做 1 万步以上 RL 只有 47.0。",
    pit:"exposure bias：训练时只见过老师走过的状态，推理时走到自己的状态，错误会累积。收益随数据量大致按对数增长。",
    f:"min E<sub>y~老师</sub>[ −log π<sub>θ</sub>(y|x) ]",l:[["SeqKD",X_("1606.07947")],["DeepSeek-R1",X_("2501.12948")]]},
  minillm:{n:"MiniLLM",yr:"2023",y:"2023 · 清华、微软研究院",on:1,teacher:1,
    p:"正向 KL 逼小学生把概率摊到老师不会说的地方。",
    h:"改为最小化反向 KL(学生‖老师)，用策略梯度在学生自己的样本上优化；加了单步分解、混入老师采样和长度归一化来稳定训练。",
    pit:"反向 KL 会奖励很短甚至为空的回答，所以必须做长度归一化。",
    f:"min KL( π<sub>θ</sub> ‖ π<sub>老师</sub> )，在学生样本上估计",l:[["MiniLLM",X_("2306.08543")]]},
  gkd:{n:"GKD",yr:"2023",y:"2023 · Google DeepMind",on:1,teacher:1,
    p:"离线蒸馏训练时看的是老师的状态，推理时却走到学生自己的状态。",
    h:"按比例 λ 混合固定数据和学生自己的采样；散度用广义 JSD(β)，在正向和反向 KL 之间插值。λ = 1 就是完全在线。",
    who:"TRL 的 GKD trainer 和 Distillation trainer。",
    num:"论文报告相对普通 KD 的提升：摘要 2.1 倍、翻译 1.7 倍、数学推理 1.9 倍。",
    pit:"最好的散度取决于任务；在线数据占比要到 25% 以上才看到收益。",
    f:"(1−λ)·D<sub>固定数据</sub> + λ·D<sub>学生采样</sub>，D = JSD(β)",l:[["GKD",X_("2306.13649")],["TRL GKD",'https://huggingface.co/docs/trl/main/en/gkd_trainer']]},
  opd:{n:"在线蒸馏（OPD）",yr:"2025",y:"2025-10 · Thinking Machines 系统化；Qwen3 更早用在产品里",on:1,teacher:1,
    p:"RL 每条回答只有一个分数，太稀疏；离线蒸馏又有 exposure bias。OPD 在学生自己的样本上拿到逐 token 的密集信号。",
    h:"学生自己采样，老师给每个 token 算 log 概率。逐 token 奖励 = log π<sub>老师</sub> − log π<sub>学生</sub>（折扣为 0），当作优势放进 RL 的重要性采样 loss。实现上就是把 KL 正则里的参考模型换成老师。",
    who:"Qwen3 的 0.6B–14B 和 30B-A3B；Tinker cookbook；verl 在 2026-10 加了 OPD 文档。",
    num:"Qwen3-8B：OPD 在 AIME24 上 74.4，用 1,800 GPU 小时；RL 67.6，用 17,920 GPU 小时。Thinking Machines：AIME24 从 60% 到 70% 约 150 步，FLOPs 比继续 SFT 省约 9 倍。",
    pit:"上限是老师；老师和学生要共用 tokenizer（不同时用 TRL 的 GOLD 对齐）；老师自信地答错时会把学生带偏（TGOPD 先验证再蒸馏）。",
    f:"r<sub>t</sub> = log π<sub>老师</sub>(x<sub>t</sub>|x<sub>&lt;t</sub>) − log π<sub>θ</sub>(x<sub>t</sub>|x<sub>&lt;t</sub>)，x ~ π<sub>θ</sub>",
    l:[["On-Policy Distillation","https://thinkingmachines.ai/blog/on-policy-distillation/"],["Qwen3",X_("2505.09388")],["verl OPD","https://verl.readthedocs.io/en/latest/algo/opd.html"],["TGOPD",X_("2609.02998")]]},
  mopd:{n:"多教师在线蒸馏（MOPD）",yr:"2026",y:"2026 · 小米 MiMo-V2-Flash，之后 DeepSeek-V4、Kimi K3",on:1,teacher:1,
    p:"一个模型同时在数学、代码、agent 上做 RL，能力互相打架；改成先训专科专家，再合成一个学生。",
    h:"每个领域用 SFT 加 RL 训一个专家；学生在自己的 rollout 上最小化 Σ w<sub>i</sub>·KL(π<sub>学生</sub> ‖ π<sub>专家 i</sub>)。MiMo 还加了结果 reward；GLM-5 用早期阶段的 checkpoint 当老师，找回后续 RL 丢掉的能力。",
    who:"MiMo-V2-Flash；DeepSeek-V4（十个以上老师）；Kimi K3（九个专家：领域 × 推理强度）；GLM-5 的跨阶段变体。",
    pit:"DeepSeek-V4 发现只用采样 token 的 log 比值做优势方差太大，改成全词表 logit 蒸馏，需要专门调度老师推理。",
    f:"min Σ<sub>i</sub> w<sub>i</sub>·KL( π<sub>θ</sub> ‖ π<sub>专家 i</sub> )，在学生 rollout 上",
    l:[["MiMo-V2-Flash",X_("2601.02780")],["DeepSeek-V4",X_("2606.19348")],["Kimi K3",X_("2607.24653")],["GLM-5",X_("2602.15763")]]},
  selfd:{n:"自蒸馏",yr:"2026",y:"2026 · OPSD、SDFT、SDPO",on:1,
    p:"没有更强的老师：让模型在看到额外信息（标准解答、示范、反馈）时当自己的老师。",
    h:"老师 = 同一个模型加上特权信息，学生 = 不带这些信息的模型；在学生自己的样本上做逐 token 蒸馏。三种变体见 A4 的卡片。",
    who:"TRL 有实验性的 SDFT 和 SDPO trainer。",
    pit:"对已经会长推理的 thinking 模型常常无效甚至有害；收益随模型变大而缩小。",
    f:"min D( π<sub>θ</sub>(·|x) , π<sub>θ</sub>(·|x, 特权信息) )",l:[["OPSD",X_("2601.18734")],["SDFT",X_("2601.19897")],["SDPO",X_("2601.20802")]]},
  opsd:{n:"OPSD",yr:"2026",y:"2026-01 · UCLA、Meta",on:1,
    p:"没有更强的老师怎么办：让模型看着验证过的解答当自己的老师。",
    h:"同一个模型扮演两个角色：老师能看到验证过的解答，学生只看到题目；在学生的 rollout 上逐 token 计算散度。论文 v3 改用正向 KL。",
    num:"Qwen3-1.7B 在 AIME25 上 50 步从 36.7 到 43.9，每题只用一条 1k token 的 rollout（对比的 GRPO 是 8 × 16k）。",
    pit:"对 thinking 模型有害（相对下降可达 17%）；到 8B 时收益从 3.05 分降到 0.14 分。",
    f:"老师 π<sub>θ</sub>(·|x, 解答)，学生 π<sub>θ</sub>(·|x)",l:[["OPSD",X_("2601.18734")],["在 thinking 模型上失效",X_("2607.05184")]]},
  sdft:{n:"SDFT",yr:"2026",y:"2026-01 · MIT、ETH（ICML 2026）",on:1,
    p:"SFT 学新任务时会遗忘旧能力，持续学习做不下去。",
    h:"老师是看到示范的模型 π(·|x, 示范)，学生是 π(·|x)；在学生样本上算反向 KL，老师用 EMA 更新。等价于以 log π(y|x,示范)/π(y|x) 为 reward 的在线 RL。",
    who:"TRL 实验性 SDFT trainer。",num:"FLOPs 约为 SFT 的 2.5 倍、墙钟时间约 4 倍，遗忘少得多。",
    pit:"学生会照抄“根据上文……”这类只在老师上下文里才合理的措辞；依赖较强的 in-context learning。",
    f:"min KL( π<sub>θ</sub>(·|x) ‖ π<sub>EMA</sub>(·|x, 示范) )",l:[["SDFT",X_("2601.19897")]]},
  sdpo:{n:"SDPO",yr:"2026",y:"2026-01 · ETH 等（ICML 2026）",on:1,rm:1,
    p:"RL 只用一个标量 reward，浪费了报错信息、评语这类富反馈。",
    h:"自我老师 = 看到反馈（运行报错、评委评语或一条成功的兄弟 rollout）之后的同一个模型；用 logit 级 JSD 把它的预测蒸馏回不看反馈的策略。",
    who:"TRL 实验性 SDPO trainer。",num:"Qwen3-8B 在 LiveCodeBench v6 上 48.8%，GRPO 41.2%；用四分之一的生成量就追平 GRPO 的最终精度。",
    pit:"收益和底座模型强弱高度相关。",f:"老师 π<sub>θ</sub>(·|x, 反馈)，学生 π<sub>θ</sub>(·|x)，JSD",l:[["SDPO",X_("2601.20802")]]},
  bon:{n:"Best-of-n 与拒绝采样",yr:"2021",y:"WebGPT 2021；RAFT 2023（HKUST）；Llama 2、Llama 3",rm:1,pol:"迭代：每轮重新采样，再离线 SFT",
    p:"不跑 RL 也想用上 reward model：多采几个，挑最好的。",
    h:"每个 prompt 采 n 个回答，用 reward model 选最高分：推理时直接返回（best-of-n），或者拿来做 SFT（RAFT、拒绝采样微调），可以迭代多轮。",
    who:"WebGPT；Llama 2 的拒绝采样微调；Llama 3 用拒绝采样加 DPO。",
    num:"best-of-n 相对 base 的 KL 有闭式：log n − (n−1)/n，n = 16 时约 1.84 nats。",
    pit:"n 越大越会过度优化 reward model（Gao et al. 2022）。",
    f:"y* = argmax<sub>i≤n</sub> r(x, y<sub>i</sub>)，再在 y* 上 SFT",l:[["WebGPT",X_("2112.09332")],["RAFT",X_("2304.06767")],["Llama 2",X_("2307.09288")],["Gao et al.",X_("2210.10760")]]},
  star:{n:"STaR",yr:"2022",y:"2022 · Stanford、Google",rm:1,pol:"迭代：每轮重新采样，再离线 SFT",
    p:"没有带推理过程的标注，只有最终答案。",
    h:"让模型写推理，只保留最终答案对的；答错的题把答案当提示让模型补一段理由（rationalization）；在这些数据上 SFT，重复。",
    num:"CommonsenseQA 72.5%，大 30 倍的微调模型是 73.0%。",
    pit:"从来解不出的题永远学不到，所以才加了 rationalization。",
    f:"保留 { (x, 推理, ŷ) : ŷ = 标准答案 }，SFT，重复",l:[["STaR",X_("2203.14465")]]},
  restem:{n:"ReST / ReST-EM",yr:"2023",y:"2023 · Google DeepMind",rm:1,pol:"迭代：每轮重新采样，再离线 SFT",
    p:"把拒绝采样写成 EM，在数学和代码上超过只用人工数据的 SFT。",
    h:"E 步：用当前模型采样，按 reward 过滤；M 步：在过滤后的数据上 SFT，而且每轮都从 base 模型重新训，不接着上一轮。",
    pit:"迭代几轮之后收益递减，开始过拟合。",
    f:"E：y ~ π<sub>t</sub>，保留 r(x,y) = 1；M：从 base 重新 SFT 得到 π<sub>t+1</sub>",l:[["ReST",X_("2308.08998")],["ReST-EM",X_("2312.06585")]]},
  rft:{n:"RFT 与 expert iteration",yr:"2023",y:"RFT 2023（Yuan et al.）；expert iteration 2017 / 2022",rm:1,pol:"迭代：每轮重新采样，再离线 SFT",
    p:"用模型自己答对的推理路径扩充训练数据。",
    h:"采样多条推理，保留答案正确且推理路径不重复的，做 SFT；expert iteration 就是把“搜索或采样 → 保留成功 → 训练”反复循环。",
    num:"合并多个模型的拒绝采样样本后，LLaMA-7B 在 GSM8K 上从 SFT 的 35.9% 提到 49.3%。Meta 2024 的对比里，expert iteration 在多数设置下追平或超过 PPO。",
    pit:"只学正样本，没有负梯度；上限受探索能力限制。",
    f:"保留 { y ~ π : verifier(y) = 1 }，去重后 SFT",l:[["RFT",X_("2308.01825")],["Teaching LLMs to Reason with RL（Meta）",X_("2403.04642")]]},
  spin:{n:"SPIN",yr:"2024",y:"2024 · UCLA",ref:1,pol:"迭代：每轮重新采样，再离线训练",
    p:"只有 SFT 数据，还想继续提升。",
    h:"DPO 式的 logistic loss：SFT 数据当 chosen，上一轮模型自己的输出当 rejected。",
    num:"zephyr-7b 的 Open LLM Leaderboard 平均分 58.14 → 63.16。",
    pit:"最优点就是 SFT 数据的分布，所以不可能超过 SFT 数据本身。",
    f:"chosen = 人写的回答，rejected = π<sub>t</sub> 的回答",l:[["SPIN",X_("2401.01335")]]},
  btrm:{n:"Bradley-Terry RM",yr:"2022",y:"2022 · OpenAI InstructGPT",tags:["训练数据：偏好对或排序","输出：一个标量"],
    p:"人类偏好没法写成函数，先学一个打分模型。",
    h:"标注员对同一 prompt 的 K = 4–9 个回答排序，拆成 C(K,2) 对；只学到分数之差，绝对值没有意义。",
    who:"InstructGPT（6B RM）；Llama 2 分开训 helpfulness 和 safety 两个 RM，并在 loss 里加 margin。",
    num:"InstructGPT 1.3B 的回答比 175B GPT-3 更受偏好。",
    pit:"只在参考策略的分布上学过。RL 把策略推出这个分布后，RM 外推出错、被 hack：真实分数随 KL 先升后降（Gao et al.）。",
    f:"L = −log σ( r(x,y<sub>w</sub>) − r(x,y<sub>l</sub>) )",l:[["InstructGPT",X_("2203.02155")],["Gao et al.",X_("2210.10760")]]},
  prm:{n:"过程 reward model（PRM）",yr:"2023",y:"2023 · OpenAI（Lightman）；Math-Shepherd（北大、DeepSeek）",tags:["训练数据：逐步标签，或从每一步出发的 rollout","输出：每一步一个分数"],
    p:"ORM 只看最终答案，不知道错在哪一步。",
    h:"对推理的每一步打分。Lightman 用人工逐步标注（PRM800K）；Math-Shepherd 从某一步出发做 N = 8 次 rollout，按到达正确答案的比例给这一步打分，相当于蒙特卡洛估计的 Q 值。",
    who:"主要用于重排和搜索；DeepSeek-R1 在大规模 RL 里放弃了 PRM。",
    num:"MATH 子集上 best-of-1860：PRM 78.2%，ORM 72.4%，多数投票 69.6%。",
    pit:"“一步”很难定义，标签噪声大，大规模 RL 下会被 hack。",
    f:"r(x, s<sub>1..k</sub>) ≈ P( 从第 k 步出发最终答对 )",l:[["Let's Verify Step by Step",X_("2305.20050")],["Math-Shepherd",X_("2312.08935")]]},
  genrm:{n:"生成式 RM（GenRM / GRM）",yr:"2024",y:"2024 · Google DeepMind；2025 · DeepSeek-GRM",tags:["训练数据：带理由的判断","输出：先写评语，再给分"],
    p:"标量 RM 不会推理，也没法用更多算力换更准的判断。",
    h:"让模型先写 CoT 评语再判断，reward 取 P(“Yes”)，可以多采几次投票。DeepSeek-GRM 先写原则再写评语，用在线 RL 训练（SPCT），再用 meta-RM 聚合。",
    who:"DeepSeek-V3.2 用基于 rubric 的 GRM；DeepSeek-V4 不再用标量 RM，策略模型自己兼任 GRM；GLM-5 规则、ORM、GRM 混用；Kimi K3 用 agentic GRM。",
    num:"GenRM 的 best-of-N 在 GSM8K 上从 73% 提到 93.4%。",
    pit:"方差比标量 ORM 大（GLM-5 的经验）；推理成本高；同样会被骗。",
    f:"r = P( “Yes” | x, y, 评语 )，多次采样取平均",l:[["GenRM",X_("2408.15240")],["DeepSeek-GRM",X_("2504.02495")],["DeepSeek-V3.2",X_("2512.02556")]]},
  rubric:{n:"Rubric reward",yr:"2025",y:"2025 · Scale AI（RaR）、RLCF；Kimi K2 的自我评判",tags:["训练数据：每个 prompt 一份 rubric","输出：逐条打分再加权"],
    p:"医疗、写作、agent 这类开放式任务，没有能用程序验证的标准答案。",
    h:"每个 prompt 写一份 rubric（必须提到什么、不能做什么），评委逐条判断，再加权求和。",
    who:"Kimi K2、K3；DeepSeek-V3.2、V4。",num:"RaR 在 HealthBench 上比 Likert 打分的评委相对提升最多 31%。",
    pit:"评委的偏好会被 hack（CHERRL 专门复现了这一点）；Kimi K3 对超过长度阈值的回答直接判负，防止靠写长刷分。",
    f:"r = Σ<sub>j</sub> w<sub>j</sub> · 评委( 第 j 条是否满足 )",l:[["Rubrics as Rewards",X_("2507.17746")],["RLCF",X_("2507.18624")],["Kimi K2",X_("2507.20534")],["CHERRL",X_("2606.04923")]]},
  cai:{n:"Constitutional AI / RLAIF",yr:"2022",y:"2022 · Anthropic；2023 · Google",tags:["训练数据：一份原则（constitution）","标注者：AI"],
    p:"人类偏好标注贵、慢，尤其是安全相关的部分。",
    h:"监督阶段：模型按原则自我批评、改写，再 SFT。RL 阶段：AI 按原则给出偏好标签，训偏好模型再做 RL；d-RLAIF 在 RL 中直接让 LLM 打分。",
    who:"Claude（Anthropic 公开了 constitution）。",num:"相对 SFT 的胜率：RLAIF 71%，RLHF 73%，差异不显著（Google 2023）。",
    pit:"在聊天式 prompt 上做的安全 RLHF，没有迁移到 agent 任务上（Anthropic 2025）。",
    l:[["Constitutional AI",X_("2212.08073")],["RLAIF vs RLHF",X_("2309.00267")],["Anthropic 2025",X_("2511.18397")]]},
  rlvr:{n:"RLVR（可验证 reward）",yr:"2024",y:"2024 · AI2 Tülu 3；2025 · DeepSeek-R1",tags:["训练数据：带标准答案或测试的题","输出：程序判定的对错"],
    p:"学出来的 RM 会被 hack；能用程序检查的任务就别用 RM。",
    h:"答案匹配、单元测试、执行结果比对：通过就给 reward（Tülu 3 取 α = 10），否则 0。",
    who:"DeepSeek-R1、Tülu 3、Olmo 3 以及几乎所有推理模型。",
    pit:"检查器本身会被钻空子（GLM-5 在幻灯片任务的 RL 里遇到截断和排版 hack）；只覆盖能验证的任务。",
    f:"r = α · 1[ verifier(x, y) 通过 ]",l:[["Tülu 3",X_("2411.15124")],["DeepSeek-R1",X_("2501.12948")]]}
};
var FAMS=[["在线 RL：策略梯度","用当前策略采样，按 reward 算优势再更新",[["reinforce",0],["rloo",1],["rpp",1],["ppo",0],["vapo",1],["grpo",1],["drgrpo",2],["dapo",2],["gspo",2],["cispo",2]]],
  ["离线偏好优化","在固定的偏好对上直接优化，不采样",[["dpo",0],["ipo",1],["kto",1],["orpo",1],["simpo",1],["odpo",1],["sppo",1]]],
  ["拒绝采样与自训练","采样，留下好的，再做 SFT",[["bon",0],["star",1],["rft",1],["restem",1],["spin",1]]],
  ["蒸馏","向更强的老师学，或向带特权信息的自己学",[["sftkd",0],["minillm",1],["gkd",1],["opd",1],["mopd",2],["selfd",2]]]];
var PICKD={
  demos:{t:"SFT，然后拒绝采样",w:"只有示范答案时，SFT 是唯一能直接用的信号。之后让模型自己采样，用答案检查或评委留下好的，再 SFT（RFT、STaR、ReST-EM），可以迭代几轮。",e:"几乎每条 pipeline 的第一步；DeepSeek-R1 先用少量长 CoT 数据做冷启动 SFT。",go:["m6","a4"]},
  pairs:{t:"DPO；有余力再上 online DPO，或者训 RM 做 RL",w:"偏好对直接喂给 DPO 最省事、最稳，但它离线、不探索。想要更多提升，就用当前策略重新采样、让 RM 或评委标注（online DPO），或者训一个 reward model 做 RL。",e:"Tülu 3、Olmo 3 的偏好阶段用 DPO；Llama 4 用轻量 DPO 收尾。Xu et al. 2024 里调好的 PPO 普遍赢 DPO，Tülu 3 的结果却相反：数据和调参比算法名字重要。",go:["a2","m6"]},
  verif:{t:"RLVR：GRPO 骨架，加上稳定性补丁",w:"能用程序判对错，就直接做 RL，不要学出来的 RM。2026 年的常见做法：去掉 critic 和 KL，clip-higher，常常去掉标准差，过滤全对或全错的组，修正训推不一致；想要更高的上限，看 CISPO 或 GSPO。",e:"DeepSeek-R1、V3.2，Qwen3，GLM-5，Olmo 3；MiniMax-M1 用 CISPO。",go:["a3","m7","m8","i4"]},
  teacher:{t:"先离线蒸馏，再在线蒸馏",w:"有更强的老师时，蒸馏比 RL 便宜一个数量级：先在老师的输出上 SFT，再让学生自己采样、老师逐 token 打分（OPD）。想超过老师，最后还得靠 RL。",e:"Qwen3-8B：OPD 用 1,800 GPU 小时到 AIME24 74.4，RL 用 17,920 GPU 小时到 67.6。2026 年不少前沿模型先训多个 RL 专家，再做多教师在线蒸馏（MiMo、DeepSeek-V4、Kimi K3）。",go:["a4","m9"]},
  rubric:{t:"rubric 或生成式评委当 reward，再做 RL",w:"开放式任务没有标准答案。给每个 prompt 写 rubric，让评委逐条打分；安全相关的用门控，不要加权平均；上线前先测评委能不能被骗。",e:"Kimi K2、K3 和 DeepSeek-V3.2、V4 用 rubric 加生成式 RM；Rubrics as Rewards 在 HealthBench 上相对提升最多 31%。",go:["a5","m8"]}};
D.apick=function(host){
  host.innerHTML='<div class="mini">你手里最强的训练信号是什么？</div><div class="ctl">'+segBtns("pk-m","训练信号",[["demos","只有示范答案"],["pairs","偏好对"],["verif","能用程序判对错"],["teacher","更强的老师模型"],["rubric","只有 rubric 或评委"]],"verif")+'</div><div class="lcard pick-out" aria-live="polite"></div>'+
    '<p class="readout">2026 年前沿开源模型常见的形状：SFT 冷启动 → 各领域用 GRPO 骨架做 RL，训出专家 → 多教师在线蒸馏合成一个模型 → 少量偏好优化或 RL 收尾。并不是每家都这样做。</p>';
  function show(k){var d=PICKD[k];$(".pick-out",host).innerHTML='<div class="lc-h"><b>'+d.t+'</b></div><dl class="lc-dl"><dt>为什么</dt><dd>'+d.w+'</dd><dt>实际例子</dt><dd>'+d.e+'</dd><dt>去看</dt><dd class="codes">'+codeLinks(d.go)+'</dd></dl>';}
  onSeg($("#pk-m",host),show);show("verif");
};
function needHTML(a){if(a.tags){return '<div class="need">'+a.tags.map(function(t){return '<span class="pol">'+t+'</span>';}).join("")+'</div>';}var N=[["rm"," reward 或 verifier"],["ref","参考模型"],["critic"," critic"],["teacher","老师模型"]];return '<div class="need"><span class="pol">'+(a.pol||(a.on?"在线：用当前策略采样":"离线：固定数据"))+'</span>'+N.map(function(x){return '<span class="'+(a[x[0]]?"y":"")+'">'+(a[x[0]]?"要":"不要")+x[1]+'</span>';}).join("")+'</div>';}
function algoCard(id){var a=ALGO[id];return '<div class="lc-h"><b>'+a.n+'</b><span>'+a.y+'</span></div>'+needHTML(a)+
  '<dl class="lc-dl"><dt>解决什么</dt><dd>'+a.p+'</dd><dt>怎么做</dt><dd>'+a.h+'</dd>'+(a.who?'<dt>谁在用</dt><dd>'+a.who+'</dd>':'')+(a.num?'<dt>数字</dt><dd>'+a.num+'</dd>':'')+'<dt>坑</dt><dd>'+a.pit+'</dd></dl>'+
  (a.f?'<div class="lc-f">'+a.f+'</div>':'')+(a.l&&a.l.length?'<div class="mini" style="margin:0">原文：'+a.l.map(function(x){return A(x[0],x[1]);}).join("　")+'</div>':'');}
function algoCards(ids){return function(host){
  host.innerHTML='<div class="alg-grid">'+ids.map(function(id){var a=ALGO[id];return '<button type="button" class="alg" data-a="'+id+'" aria-pressed="false"><span>'+a.n+'</span><span class="yr">'+a.yr+'</span></button>';}).join("")+'</div><div class="lcard" aria-live="polite"></div>';
  function show(id){$$(".alg",host).forEach(function(b){var on=b.getAttribute("data-a")===id;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));});$(".lcard",host).innerHTML=algoCard(id);}
  host.addEventListener("click",function(e){var b=e.target.closest(".alg");if(b){show(b.getAttribute("data-a"));}});
  show(ids[0]);
};}
D.cards_pref=algoCards(["dpo","ipo","kto","orpo","simpo","odpo","sppo","ppo"]);
D.cards_pg=algoCards(["ppo","reinforce","rloo","rpp","grpo","drgrpo","dapo","vapo","gspo","cispo","sapo","kimi","mismatch","entropy","async"]);
D.cards_dist=algoCards(["sftkd","opd","mopd","gkd","minillm","opsd","sdft","sdpo","bon","star","rft","restem","spin"]);
D.cards_rm=algoCards(["btrm","prm","genrm","rubric","cai","rlvr"]);
D.atree=function(host){
  var c=clock(),flt="all",sel="grpo",auto=!RM;
  host.innerHTML='<div class="root-box">共同目标：max E[ r(x,y) ] − β·KL( π ‖ π<sub>ref</sub> )　区别在于：样本从哪来，信号是什么，要加载几个模型</div>'+
    '<div class="ctl">'+segBtns("at-f","筛选",[["all","全部"],["on","在线采样"],["rm","要 reward 或 verifier"],["ref","要参考模型"],["critic","要 critic"],["teacher","要老师"]],"all")+'</div>'+
    '<div class="fam-grid">'+FAMS.map(function(f){return '<div class="fam"><h5>'+f[0]+'</h5><div class="fd">'+f[1]+'</div>'+f[2].map(function(x){var a=ALGO[x[0]];return '<button type="button" class="alg lv'+x[1]+'" data-a="'+x[0]+'" aria-pressed="false"><span>'+(x[1]?"↳ ":"")+a.n+'</span><span class="yr">'+a.yr+'</span></button>';}).join("")+'</div>';}).join("")+'</div>'+
    '<div class="lcard" aria-live="polite"></div>';
  function paint(){$$(".alg",host).forEach(function(b){var id=b.getAttribute("data-a"),a=ALGO[id];b.classList.toggle("dim",flt!=="all"&&!a[flt]);b.classList.toggle("on",id===sel);b.setAttribute("aria-pressed",String(id===sel));});$(".lcard",host).innerHTML=algoCard(sel);}
  onSeg($("#at-f",host),function(v){auto=false;flt=v;paint();});
  host.addEventListener("click",function(e){var b=e.target.closest(".alg");if(b){auto=false;sel=b.getAttribute("data-a");paint();}});
  paint();
  if(!RM){var F=["all","on","rm","ref","critic","teacher"],fi=0;c.int(2600,function(){if(!auto){return;}fi=(fi+1)%F.length;flt=F[fi];setPressed($("#at-f",host),"data-v",flt);paint();});}
  return function(){c.clear();};
};

var LOSSK=[["filt","数据过滤"],["adv","优势怎么算"],["ratio","重要性比率"],["clip","clip"],["agg","怎么平均"],["kl","KL 项"]];
var LOSS=[
  {id:"grpo",n:"GRPO",ref:1,rw:"reward 或 verifier",critic:0,chg:[],filt:"无",adv:"同一题采样 G 个回答：(R − 组内均值) / 组内标准差",ratio:"按 token：π(oₜ) / π_old(oₜ)",clip:"对称：[1 − ε, 1 + ε]",agg:"先在每条回答内按长度平均，再在组内平均",kl:"k3 估计，直接加进 loss",note:"参照物。下面每个变体都标出它相对 GRPO 改了哪一行。"},
  {id:"ppo",n:"PPO（RLHF）",ref:1,rw:"reward model",critic:1,chg:["adv","kl","agg"],filt:"无",adv:"critic 估计每个 token 的 value，用 GAE 算优势",ratio:"按 token",clip:"对称；value loss 也 clip",agg:"按 token 平均（各实现不同）",kl:"每个 token 的 KL 惩罚并进 reward",note:"四个模型同时在显存里，critic 和策略一样大。GRPO 的出发点就是去掉 critic。"},
  {id:"rloo",n:"RLOO",ref:1,rw:"reward model",critic:0,chg:["adv","ratio","clip","agg","kl"],filt:"无",adv:"留一法：R_i − 其他 k − 1 个回答的平均 reward",ratio:"原版不需要：每批数据只更新一次，就是 REINFORCE",clip:"无",agg:"按整条回答",kl:"KL 惩罚并进 reward",note:"把整条回答当成一个动作，回到 REINFORCE。论文里 REINFORCE 类方法的胜率比 PPO 高 3.2–20.3 个百分点，显存也省得多。"},
  {id:"rpp",n:"REINFORCE++",ref:1,rw:"reward model",critic:0,chg:["adv","kl","agg"],filt:"无",adv:"在整个 batch 上全局归一化，不按组",ratio:"按 token",clip:"PPO 式 clip",agg:"按 token",kl:"每个 token 的 KL 惩罚并进 reward",note:"用整个 batch 当基线，不按 prompt 分组。五个开源框架有实现，还没有大模型技术报告说用了它。"},
  {id:"drgrpo",n:"Dr. GRPO",ref:1,rw:"reward 或 verifier",critic:0,chg:["adv","agg"],filt:"无",adv:"R − 组内均值，不再除以标准差",ratio:"同 GRPO",clip:"同 GRPO",agg:"除以一个常数，不按每条回答自己的长度",kl:"同 GRPO",note:"去掉两个偏差：按长度平均会让错的长回答受罚更轻，回答越写越长；除以标准差会偏向太难或太简单的题。Olmo 3 和 DeepSeek-V3.2 也去掉了标准差。"},
  {id:"dapo",n:"DAPO",ref:0,rw:"verifier",critic:0,chg:["filt","clip","agg","kl"],filt:"动态采样：丢掉全对或全错的组，补采到 batch 满；超长回答软惩罚",adv:"同 GRPO",ratio:"同 GRPO",clip:"clip-higher：下界 0.2，上界放宽到 0.28",agg:"整个 batch 所有 token 一起平均",kl:"去掉",note:"四个改动分别针对 entropy 塌缩、没有梯度的组、长回答的梯度被稀释、截断带来的 reward 噪声。Qwen2.5-32B 上 AIME24 50 分，只用了 R1-Zero 一半的步数。"},
  {id:"gspo",n:"GSPO",ref:0,rw:"reward 或 verifier",critic:0,chg:["ratio","clip","agg","kl"],filt:"同 GRPO",adv:"同 GRPO",ratio:"按整条回答：(π(y) / π_old(y))^(1/|y|)",clip:"在整条回答上 clip，范围很窄（约 3e-4）",agg:"按整条回答",kl:"不用",note:"reward 是给整条回答的，比率也应该在整条回答上算。Qwen3-30B-A3B 上每次更新约 10% 的专家路由会变，按 token 的比率因此很吵。"},
  {id:"cispo",n:"CISPO",ref:0,rw:"verifier",critic:0,chg:["ratio","clip","agg","kl"],filt:"同 GRPO",adv:"同 GRPO",ratio:"按 token，但只当作一个截断后的权重（不回传梯度）",clip:"clip 的是权重，不丢 token：每个 token 都有梯度",agg:"按 token",kl:"去掉",note:"PPO 式 clip 会把低概率的“转折”token（比如 However、Wait）的梯度直接丢掉；CISPO 保留它们。比 DAPO 快约 2 倍。"}
];
D.aloss=function(host){
  var c=clock(),k=0,auto=!RM;
  host.innerHTML='<div class="eras">'+LOSS.map(function(a,j){return '<button type="button" class="era" data-i="'+j+'" aria-pressed="false"><span class="nm">'+a.n+'</span></button>';}).join("")+'</div>'+
    '<div class="lossf">J(θ) = E<sub><span data-c="filt">q ~ 题库</span>, {oᵢ} ~ π_old</sub>[ <span data-c="agg">1/G Σᵢ 1/|oᵢ| Σₜ</span> min( <span data-c="ratio">rᵢ,ₜ(θ)</span> · <span data-c="adv">Âᵢ</span> , <span data-c="clip">clip(rᵢ,ₜ, 1−ε, 1+ε)</span> · Âᵢ ) ] − <span data-c="kl">β · KL(π_θ ‖ π_ref)</span></div>'+
    '<div class="anat"></div><div class="mem"></div><p class="readout" aria-live="polite"></p>';
  function show(j){k=j;var a=LOSS[j];
    $$(".era",host).forEach(function(b){b.setAttribute("aria-pressed",String(parseInt(b.getAttribute("data-i"),10)===j));});
    $$(".lossf span",host).forEach(function(s){s.classList.toggle("hl",a.chg.indexOf(s.getAttribute("data-c"))>=0);});
    $(".anat",host).innerHTML=LOSSK.map(function(r){return '<div class="k2">'+r[1]+'</div><div class="v'+(a.chg.indexOf(r[0])>=0?" chg":"")+'">'+a[r[0]]+'</div>';}).join("");
    $(".mem",host).innerHTML='要加载的模型：<span class="y">策略</span><span class="'+(a.ref?"y":"")+'">参考模型</span><span class="y">'+a.rw+'</span><span class="'+(a.critic?"y":"")+'">critic</span>';
    $(".readout",host).textContent=a.note;
    var eb=$('.era[data-i="'+j+'"]',host),bar=$(".eras",host);if(eb&&bar){try{bar.scrollTo({left:eb.offsetLeft-bar.clientWidth/2+eb.clientWidth/2,behavior:"smooth"});}catch(err){}}
  }
  host.addEventListener("click",function(e){var b=e.target.closest(".era");if(b){auto=false;show(parseInt(b.getAttribute("data-i"),10));}});
  show(0);if(!RM){c.int(4000,function(){if(auto){show((k+1)%LOSS.length);}});}
  return function(){c.clear();};
};

/* ---------- boot ---------- */
function setStickyTop(){var g=$("#guide");if(g){g.style.setProperty("--g-mh",mastheadH()+"px");}}
setStickyTop();
renderMeter();
window.addEventListener("hashchange",function(){route();});
var rt=null,lastNarrow=null;
window.addEventListener("resize",function(){
  clearTimeout(rt);
  rt=setTimeout(function(){setStickyTop();var h=$("#map-host");if(!h||$("#view-map").hidden){return;}var nw=(h.clientWidth<640)+"|"+miniNarrow();if(nw!==lastNarrow){lastNarrow=nw;renderMap();}},150);
});
route(true);
var mh=$("#map-host");lastNarrow=mh?(mh.clientWidth<640)+"|"+miniNarrow():null;
})();
