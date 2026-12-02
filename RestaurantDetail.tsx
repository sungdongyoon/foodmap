import {useEffect,useState} from 'react';
import {Alert,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {setStringAsync} from 'expo-clipboard';
import {type Restaurant,verifiedDetails} from './restaurants';
import {semanticTokens} from './tokens';

type Props = {place:Restaurant; mode:'light'|'dark'; onBack:()=>void};

export default function RestaurantDetail({place,mode,onBack}:Props) {
  const details = verifiedDetails(place);
  const [now,setNow] = useState(Date.now);
  const [copied,setCopied] = useState(false);
  useEffect(() => {
    if (!details) return;
    const timer = setInterval(()=>setNow(Date.now()),15000);
    return () => clearInterval(timer);
  },[details]);

  // Use Korean local hours regardless of the phone's timezone.
  const local = new Date(now + 9*60*60*1000);
  const clock = local.toISOString().slice(11,16);
  let status = '영업 정보 미확인';
  if (details) {
    if (!details.days.includes(local.getUTCDay())) status = '정기 휴무';
    else if (details.periods.some(([start,end])=>start<=clock && clock<end)) status = '영업 중';
    else if (details.periods.some(([start])=>start<=clock) && details.periods.some(([start])=>start>clock)) status = '휴게 시간';
    else status = '영업 종료';
  }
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
  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
      <Text style={[styles.label,secondary]}>‹  목록으로</Text>
    </Pressable>
    <Text accessibilityRole="header" style={[styles.name,primary]}>{place.name}</Text>
    <Text style={[styles.body,secondary]}>{place.category || '카테고리 미확인'}</Text>
    <View style={styles.hours}>
      <Text style={[styles.label,primary]}>{status}</Text>
      {details && <Text style={[styles.body,secondary]}>{details.schedule}</Text>}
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
  </ScrollView>;
}
const styles = StyleSheet.create({
  content:{paddingHorizontal:20,paddingBottom:24,gap:5},
  back:{alignSelf:'flex-start',minHeight:44,justifyContent:'center'},
  name:{fontFamily:'Pretendard-Bold',fontSize:25},
  body:{fontFamily:'Pretendard-Regular',fontSize:15,lineHeight:22},
  label:{fontFamily:'Pretendard-SemiBold',fontSize:14},
  hours:{marginTop:16,gap:6,marginBottom:9},
  actions:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:18},
  badge:{minHeight:40,paddingHorizontal:16,borderRadius:20,justifyContent:'center'},
});
