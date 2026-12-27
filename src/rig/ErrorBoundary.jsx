import React from 'react'
import './errorBoundary.css'

export class ErrorBoundary extends React.Component{
  constructor(props){
    super(props)
    this.state={error:null}
  }
  static getDerivedStateFromError(error){
    return {error}
  }
  componentDidCatch(error,info){
    console.error('[ErrorBoundary]',error,info)
  }
  componentDidUpdate(prevProps){
    if(prevProps.resetKey!==this.props.resetKey&&this.state.error){
      this.setState({error:null})
    }
  }
  render(){
    if(!this.state.error)return this.props.children
    const {onRecover,scope='panel'}=this.props
    let en=this.props.en
    if(en===undefined){
      try{en=typeof localStorage!=='undefined'&&localStorage.getItem('rig-language')==='en'}catch{en=false}
    }
    const title=en?'Display interrupted':'画面暂时异常'
    const message=en
      ?'This view encountered an unexpected error. Retry this view or return to the factory overview.'
      :'当前视图遇到未预期的异常，可尝试重试当前视图或返回厂区总览。'
    const retry=en?'Retry view':'重试当前视图'
    const recover=onRecover?(en?'Back to overview':'返回厂区总览'):(en?'Reload page':'重新加载页面')
    return <div className={'errorFallback'+(scope==='root'?' rootFallback':'')} role="alert">
      <div className="errorCard">
        <strong>{title}</strong>
        <p>{message}</p>
        <div className="errorActions">
          <button type="button" onClick={()=>this.setState({error:null})}>{retry}</button>
          <button type="button" className="primary" onClick={()=>{
            this.setState({error:null})
            if(onRecover)onRecover()
            else window.location.reload()
          }}>{recover}</button>
        </div>
      </div>
    </div>
  }
}
