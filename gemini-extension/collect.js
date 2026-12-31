// The repository's sync provider supplies batches in chronological message order.
export async function collect(sync,{progress,stopped}){
 const chats=new Map()
 let state={},detected=0,processed=0,failures=0,error=null
 try{
  do{
   const result=await sync({
    state,
    log(){failures++},
    async report(update){
     if(stopped())throw Error('stopped')
     detected=update.detected??detected
     processed=update.processed??processed
     progress({detected,processed})
    },
    async push(_source,_adapter,batch){
     for(const c of batch){
      if(!c.externalId||!c.messages.length)continue
      const stamp=c.updatedAt||c.createdAt
      chats.set(c.externalId,{
       id:c.externalId,title:c.title,create_time:c.createdAt/1000,update_time:stamp/1000,
       messages:c.messages.map(m=>({role:m.role,content:m.content,model:m.model||undefined,create_time:(m.createdAt||stamp)/1000}))
      })
     }
     return batch.length
    }
   })
   state=result.state
   if(!result.hasMore)break
  }while(!stopped())
 }catch(e){error=e.name==='NotLoggedInError'?'login':'read'}
 return {conversations:[...chats.values()],detected,processed,failures,error,stopped:stopped()}
}
