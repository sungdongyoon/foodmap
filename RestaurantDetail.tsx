import {useMemo,useRef,useState} from 'react';
import {Alert,Animated,Linking,PanResponder,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {setStringAsync} from 'expo-clipboard';
import {type Restaurant,verifiedDetails} from './restaurants';
import {semanticTokens} from './tokens';

type Props = {place:Restaurant; mode:'light'|'dark'; onBack:()=>void; offset:Animated.Value; bottomInset:number; onContentHeight:(height:number)=>void};

export default function RestaurantDetail({place,mode,onBack,offset,bottomInset,onContentHeight}:Props) {
  const scrollY = useRef(0);
  // Ref reads are deferred until touch events.
  // eslint-disable-next-line react-hooks/refs
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_,gesture) =>
      scrollY.current <= 0 && gesture.dy > 8 && gesture.dy > Math.abs(gesture.dx),
    onPanResponderGrant: () => offset.stopAnimation(),
    onPanResponderMove: (_,gesture) => offset.setValue(Math.max(0,gesture.dy)),
    onPanResponderRelease: (_,gesture) => {
      if (gesture.dy > 80 || (gesture.dy > 20 && gesture.vy > 0.6)) {
        onBack();
      } else {
        Animated.spring(offset,{toValue:0,useNativeDriver:false,damping:24,stiffness:240}).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(offset,{toValue:0,useNativeDriver:false,damping:24,stiffness:240}).start();
    },
  }),[offset,onBack]);
  const details = verifiedDetails(place);
  const [copied,setCopied] = useState(false);
  const color = (key:keyof typeof semanticTokens)=>semanticTokens[key][mode];
  const primary = {color:color('text/primary')};
  const secondary = {color:color('text/secondary')};
  const badge = [styles.badge,{backgroundColor:color('bg/subtle')}];
  async function copyLink() {
    const term = [place.name,place.address].filter(Boolean).join(' ');
    try {
      const success = await setStringAsync('https://map.naver.com/p/search/'+encodeURIComponent(term));
      if (success) setCopied(true);
      else Alert.alert('링크를 복사하지 못했어요.');
    } catch { Alert.alert('링크를 복사하지 못했어요.'); }
  }
  return <View style={styles.panel} {...drag.panHandlers}>
    <View style={styles.gripArea} {...drag.panHandlers} onMoveShouldSetResponder={()=>true}

      accessible accessibilityRole="button" accessibilityLabel="매장 상세 닫기" onAccessibilityTap={onBack}>
      <View style={[styles.grip,{backgroundColor:color('border/input')}]}/>
    </View>
    <ScrollView bounces={false} scrollEventThrottle={16}
      onScroll={event => {scrollY.current = Math.max(0,event.nativeEvent.contentOffset.y);}}
      onContentSizeChange={(_,height)=>onContentHeight(height+32)}
      contentContainerStyle={[styles.content,{paddingBottom:bottomInset+20}]} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
      <Text style={[styles.label,secondary]}>‹  목록으로</Text>
    </Pressable>
    <Text accessibilityRole="header" style={[styles.name,primary]}>{place.name}</Text>
    <Text style={[styles.body,secondary]}>{place.category || '카테고리 미확인'}</Text>
    <View style={styles.hours}>
      {details ? (
        <Text style={[styles.body,primary]}>
          <Text style={[styles.hoursLabel,secondary]}>영업시간  </Text>
          <Text style={styles.hoursValue}>{details.schedule.replace(/\s*[~～–]\s*/g,' ~ ')}</Text>
        </Text>
      ) : <Text style={[styles.body,secondary]}>영업시간 미확인</Text>}
    </View>
    <Text selectable style={[styles.body,primary]}>{place.address || '주소 미확인'}</Text>
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" disabled={!details?.phone} accessibilityState={{disabled:!details?.phone}}
        style={badge} onPress={()=>details && Linking.openURL('tel:'+details.phone).catch(()=>Alert.alert('전화 앱을 열 수 없어요.'))}>
        <Text style={[styles.label,details?.phone ? primary : secondary]}>{details?.phone ? '전화' : '전화번호 미등록'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={[styles.badge,{backgroundColor:color('brand/solid')}]} onPress={copyLink}>
        <Text accessibilityLiveRegion="polite" style={[styles.label,{color:color('text/on-brand')}]}>{copied ? '복사됨' : '링크 복사'}</Text>
      </Pressable>
    </View>
  </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  panel:{flex:1},
  gripArea:{height:32,alignItems:'center',justifyContent:'center'},
  grip:{width:44,height:4,borderRadius:2},
  content:{paddingHorizontal:20,paddingBottom:24,gap:5},
  back:{alignSelf:'flex-start',minHeight:44,justifyContent:'center'},
  name:{fontFamily:'Pretendard-Bold',fontSize:25},
  body:{fontFamily:'Pretendard-Regular',fontSize:15,lineHeight:22},
  label:{fontFamily:'Pretendard-SemiBold',fontSize:14},
  hoursValue:{fontFamily:'Pretendard-SemiBold'},
  hoursLabel:{fontFamily:'Pretendard-Medium',fontSize:13},
  hours:{marginTop:16,gap:6,marginBottom:9},
  actions:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:18},
  badge:{minHeight:40,paddingHorizontal:16,borderRadius:20,justifyContent:'center'},
});
