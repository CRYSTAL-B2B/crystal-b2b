import { createDockController } from './dockController';
import { createBubbleController } from './bubbleController';
import { createVideoController } from './videoController';
import { observePresence } from './presenceController';
import { getGsap } from '@/lib/gsap';
export function mountFloatingAvatar(root:HTMLElement,panel:HTMLElement,signal:AbortSignal,onLead:(task?:string)=>void){
  const handle=root.querySelector<HTMLButtonElement>('.avatar-handle')!;
  const media=createVideoController(root,signal);
  let bubble:ReturnType<typeof createBubbleController>|null=null,destroyed=false,away=false;
  let reactionTimer:ReturnType<typeof setTimeout>|undefined;
  function pulse(reason:string){
    clearTimeout(reactionTimer);root.dataset.reaction=reason;
    reactionTimer=setTimeout(()=>delete root.dataset.reaction,1000);
  }
  const dock=createDockController(root,handle,{
    layout(){bubble?.layout();},
    interaction(state){bubble?.update();if(state==='dragging')media.rest();else if(state==='idle')media.resume();},
    click(){bubble?.toggle();},
  });
  bubble=createBubbleController(root,panel,dock,visible=>{if(visible)pulse('heading');},onLead);
  // Плашки-комментарии к секциям при прокрутке отключены: аватар молчит, пока
  // на него не нажали. Подписка на заголовки снята здесь - сам
  // headingController и bubble.setSection оставлены нетронутыми, чтобы
  // поведение можно было вернуть одной строкой.
  function click(event:MouseEvent){
    if(root.inert||document.hidden||(dock.moving||(dock.suppressingClick&&event.detail>0))||!(event.target instanceof Element))return;
    pulse('click');media.glint();
  }
  // Capture before app handlers: preserve the link/button action and never preventDefault.
  document.addEventListener('click',click,true);
  // Нажатие мыши опережает click примерно на 0,1 с - этого хватает, чтобы
  // вспышка успела загрузиться. Касание не подходит: с него начинается и прокрутка.
  function press(event:PointerEvent){if(event.pointerType==='mouse'&&!root.inert)media.warm();}
  document.addEventListener('pointerdown',press,true);
  void getGsap().then(runtime=>{if(!destroyed&&!signal.aborted){dock.setAnimator(runtime.gsap);bubble?.setAnimator(runtime.gsap);}}).catch(()=>{});
  function overlay(){
    const blocked=away||document.body.dataset.modalOpen==='true'||document.body.dataset.navigationOpen==='true'||document.hidden;
    root.inert=blocked;bubble?.block(blocked);media.block(blocked);if(blocked)dock.cancel();
  }
  const observer=new MutationObserver(overlay);observer.observe(document.body,{attributes:true,attributeFilter:['data-modal-open','data-navigation-open']});
  document.addEventListener('visibilitychange',overlay);overlay();
  const stopPresence=observePresence(({compact,hidden})=>{
    dock.setCompact(compact);
    if(hidden===away)return;
    away=hidden;root.dataset.away=String(hidden);overlay();
  });
  return ()=>{destroyed=true;clearTimeout(reactionTimer);document.removeEventListener('click',click,true);document.removeEventListener('pointerdown',press,true);stopPresence();observer.disconnect();document.removeEventListener('visibilitychange',overlay);bubble?.destroy();dock.destroy();media.destroy();};
}
