import React, {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Animated, BackHandler, Easing, FlatList, Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFonts} from 'expo-font';
import {StatusBar} from 'expo-status-bar';
import {brand,semanticTokens} from './tokens';
import RestaurantDetail from './RestaurantDetail';
import RestaurantMap from './RestaurantMap';
import {type Restaurant, type Category, categories, hasVerifiedNightHours} from './restaurants';

import {useRestaurantSearch} from './useRestaurantSearch';

const AnimatedSafeArea = Animated.createAnimatedComponent(SafeAreaView);

type Mode = 'light' | 'dark';

const clampFraction = (value: number) => Math.max(0.22, Math.min(0.86, value));

function LoadingSpinner({mode}:{mode:Mode}) {
  const [rotation] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.loop(Animated.timing(rotation,{
      toValue:1,duration:1000,easing:Easing.linear,useNativeDriver:true,
    }));
    animation.start();
    return () => animation.stop();
  },[rotation]);
  return <View accessible={false} style={spinnerStyles.container}>
    <View style={[spinnerStyles.track,{borderColor:semanticTokens['border/default'][mode]}]}/>
    <Animated.View style={[spinnerStyles.arc,{
      transform:[{rotate:rotation.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}],
    }]}/>
  </View>;
}
const spinnerStyles = StyleSheet.create({
  container:{width:34,height:34,alignItems:'center',justifyContent:'center'},
  track:{position:'absolute',width:34,height:34,borderRadius:17,borderWidth:3},
  arc:{position:'absolute',width:34,height:34,borderRadius:17,borderWidth:3,
    borderColor:'transparent',borderTopColor:brand.lime,borderRightColor:brand.lime},
});

function Home() {
  const insets = useSafeAreaInsets();
  const closeVersion = useRef(0);
  const [detailHeight,setDetailHeight] = useState(340);
  const [nightOnly,setNightOnly] = useState(false);
  const [detailOffset] = useState(() => new Animated.Value(0));
  const [selected,setSelected] = useState<Restaurant | null>(null);
  useEffect(() => {
    if (!selected) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress',() => {
      setSelected(null);
      return true;
    });
    return () => subscription.remove();
  },[selected]);
  function openDetail(place: Restaurant) {
    Keyboard.dismiss();
    closeVersion.current++;
    detailOffset.stopAnimation();
    detailOffset.setValue(0);
    setSelected(place);
  }
  const [transition] = useState(() => new Animated.Value(0));
  const surfaces = useMemo(() => {
    const blend = (light: string, dark: string) => transition.interpolate({
      inputRange:[0,1], outputRange:[light,dark],
    });
    const {light,dark} = semanticTokens['bg/surface'];
    return {
      canvas:blend(semanticTokens['bg/canvas'].light, semanticTokens['bg/canvas'].dark),
      surface:blend(light,dark),
      subtle:blend(semanticTokens['bg/subtle'].light, semanticTokens['bg/subtle'].dark),
      button:blend(light,brand.lime),
    };
  },[transition]);
  function toggleNight() {
    setSelected(null);
    setNightOnly(!nightOnly);
    Animated.timing(transition, {
      toValue:nightOnly ? 0 : 1, duration:240,
      easing:Easing.inOut(Easing.ease), useNativeDriver:false,
    }).start();
  }
  const mode = nightOnly ? 'dark' : 'light';
  const s = styles[mode];
  const [focused,setFocused] = useState(false);
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState<Category>('전체');
  const [height,setHeight] = useState(0);
  const [fraction] = useState(() => new Animated.Value(0.36));
  const start = useRef(0.36);
  const closeDetail = useCallback(() => {
    const version = ++closeVersion.current;
    Animated.timing(detailOffset,{
      toValue:height,duration:180,useNativeDriver:false,
    }).start(({finished}) => {
      if (finished && closeVersion.current === version) setSelected(null);
    });
  },[detailOffset,height]);


  const [searchRect,setSearchRect] = useState<string | null>(null);
  function onMapBounds(rect:string) {
    setSearchRect(rect);
  }
  const search = useRestaurantSearch(searchRect,query,category,nightOnly);
  const places = useMemo(() => nightOnly ? search.places.filter(hasVerifiedNightHours) : search.places,[search.places,nightOnly]);
  // PanResponder stores these callbacks; ref access happens only during touch events.
  // eslint-disable-next-line react-hooks/refs
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_,g) => Math.abs(g.dy)>3,
    onPanResponderGrant: () => {
      fraction.stopAnimation(value => { start.current = value; });
      Keyboard.dismiss();
    },
    onPanResponderMove: (_,g) => {
      fraction.setValue(clampFraction(start.current - g.dy / Math.max(height,1)));
    },
    onPanResponderRelease: (_,g) => {
      const momentum = Math.max(-64, Math.min(64, g.vy * 120));
      const target = clampFraction(start.current - (g.dy + momentum) / Math.max(height,1));
      Animated.spring(fraction, {
        toValue: target, stiffness: 240, damping: 30, mass: 1,
        overshootClamping: true, restDisplacementThreshold: 0.0005,
        restSpeedThreshold: 0.001, useNativeDriver: false,
      }).start();
    },
  }),[height,fraction]);

  return <AnimatedSafeArea edges={['top','left','right']} style={[s.screen,{backgroundColor:surfaces.canvas}]}>
    <StatusBar style={nightOnly ? 'light' : 'dark'}/>
    <View style={s.toolbar}>
      <Animated.View style={[s.searchField, focused && s.searchFocused,{backgroundColor:focused ? surfaces.surface : surfaces.subtle}]}>
        <View pointerEvents="none" style={s.searchIcon}>
          <View style={s.lens}/><View style={s.stem}/>
        </View>
        <TextInput style={s.search} accessibilityLabel="음식점 검색" placeholder="음식점 이름이나 메뉴 검색"
          keyboardAppearance={mode} placeholderTextColor={semanticTokens['text/tertiary'][mode]} value={query} onChangeText={value => {setSelected(null); setQuery(value);}}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          underlineColorAndroid="transparent" returnKeyType="search" clearButtonMode="while-editing"/>
      </Animated.View>
      <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {categories.map(item => <Pressable key={item} accessibilityRole="button" accessibilityState={{selected:item===category}}
          onPress={() => {setSelected(null); setCategory(item); Keyboard.dismiss();}} style={s.chipTarget}>
          <View style={[s.chip,item===category && s.active]}>
          <Text style={[s.chipLabel,item===category && s.activeLabel]}>{item}</Text>
          </View>
        </Pressable>)}
      </ScrollView>
    </View>
    <View style={s.body} onLayout={e=>setHeight(e.nativeEvent.layout.height)}>
      <RestaurantMap bottomOverlayHeight={Math.min(detailHeight,height*0.72)} selected={selected} onBounds={onMapBounds} onSelect={openDetail}
        places={places} nightOnly={nightOnly}/>
      <Animated.View pointerEvents={selected ? 'none' : 'auto'}
        style={[s.sheet,{backgroundColor:surfaces.surface,height:Animated.multiply(height,fraction),
          display:selected ? 'none' : 'flex'}]}>
        <View style={{flex:1}}>
        <View {...drag.panHandlers} style={s.handleArea} accessible accessibilityRole="adjustable" accessibilityLabel="음식점 목록 높이"
          accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={e=>{
            const delta = e.nativeEvent.actionName === 'increment' ? 0.2 : -0.2;
            fraction.stopAnimation(value => fraction.setValue(clampFraction(value + delta)));
          }}>
          <View style={s.handle}/><Text style={s.title}>음식점 <Text style={s.count}>{places.length}</Text></Text>
        </View>
        <FlatList data={places} keyExtractor={item=>item.id} keyboardShouldPersistTaps="handled"
          ListEmptyComponent={search.loading ? undefined : <View><Text style={s.meta}>{search.message || (nightOnly ? '이 지역에서 야간 영업시간이 확인된 음식점이 아직 없어요.' : '검색 조건에 맞는 음식점이 없어요.')}</Text>
            {!!search.message && <Text accessibilityRole="button" onPress={search.retry} style={s.name}>다시 시도</Text>}</View>}
          contentContainerStyle={[s.list,{paddingBottom:insets.bottom+12}]} renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>openDetail(item)} style={s.row}>
            <View style={s.rowHeading}><Text style={[s.name,{flex:1}]}>{item.name}</Text><Text style={s.chevron}>›</Text></View><Text style={s.meta}>{item.category.split(' > ').pop()} · {item.address}</Text>
          </Pressable>}/>
        </View>
      </Animated.View>
      {selected && (
        <Animated.View style={[s.sheet,{backgroundColor:surfaces.surface,
          height:Math.min(detailHeight,height*0.72),transform:[{translateY:detailOffset}]}]}>
          <RestaurantDetail key={selected.id} place={selected} mode={mode} offset={detailOffset}
            bottomInset={insets.bottom} onContentHeight={setDetailHeight} onBack={closeDetail}/>
        </Animated.View>
      )}
      <Animated.View style={[s.nightButton,{backgroundColor:surfaces.button}]}>
      <Pressable style={s.nightTarget} accessibilityRole="switch" accessibilityLabel="야간 영업 음식점 필터"
        accessibilityState={{checked:nightOnly}} onPress={toggleNight}>
        {nightOnly ? <Text style={s.off}>off</Text> : <View style={s.moon}><View style={s.moonCutout}/></View>}
      </Pressable>
      </Animated.View>
    </View>
    {search.loading && (
      <View pointerEvents="none" style={s.loadingOverlay}>
        <View style={s.loadingCard} accessible accessibilityLabel="매장 정보를 불러오고 있습니다"
          accessibilityLiveRegion="polite" accessibilityState={{busy:true}}>
          <LoadingSpinner mode={mode}/>
          <Text style={s.loadingText}>매장 정보를 불러오고 있습니다</Text>
        </View>
      </View>
    )}
  </AnimatedSafeArea>;
}
export default function App() {
  const [loaded, error] = useFonts({
    'Pretendard-Regular': require('./assets/fonts/Pretendard-Regular.otf'),
    'Pretendard-Medium': require('./assets/fonts/Pretendard-Medium.otf'),
    'Pretendard-SemiBold': require('./assets/fonts/Pretendard-SemiBold.otf'),
    'Pretendard-Bold': require('./assets/fonts/Pretendard-Bold.otf'),
  });
  if (!loaded && !error) return null;
  return <SafeAreaProvider><Home/></SafeAreaProvider>;
}
function makeStyles(mode: Mode) {
  const color = (name: keyof typeof semanticTokens) => semanticTokens[name][mode];
  return StyleSheet.create({
  loadingOverlay:{position:'absolute',top:0,right:0,bottom:0,left:0,alignItems:'center',justifyContent:'center'},
  loadingCard:{alignItems:'center',gap:14,paddingHorizontal:24,paddingVertical:27,borderRadius:16,
    backgroundColor:color('bg/surface'),boxShadow:'0px 4px 24px rgba(0,0,0,0.16)'},
  loadingText:{fontFamily:'Pretendard-SemiBold',fontSize:12,color:color('text/primary')},
  nightButton:{position:'absolute',top:12,right:16,width:44,height:44,borderRadius:18,
    backgroundColor:color('bg/surface'),alignItems:'center',justifyContent:'center',boxShadow:'0px 2px 10px rgba(0,0,0,0.18)'},
  nightTarget:{width:'100%',height:'100%',alignItems:'center',justifyContent:'center'},
  moon:{width:22,height:22,borderRadius:11,overflow:'hidden',backgroundColor:'#F4B625'},
  moonCutout:{position:'absolute',width:20,height:20,borderRadius:10,top:-4,left:7,backgroundColor:color('bg/surface')},
  off:{fontFamily:'Pretendard-Bold',fontSize:16,color:brand.charcoal},

  screen:{flex:1,backgroundColor:color('bg/canvas')},body:{flex:1,overflow:'hidden'},toolbar:{paddingTop:10,paddingBottom:4,gap:4},
  searchField:{
    marginHorizontal:20, minHeight:46, borderRadius:24, backgroundColor:color('bg/subtle'),
    borderWidth:1, borderColor:'transparent', flexDirection:'row', alignItems:'center',
  },
  searchFocused:{borderColor:color('border/focus'),backgroundColor:color('bg/surface')},
  searchIcon:{width:18,height:18,marginLeft:14,marginRight:9},
  lens:{width:13,height:13,borderWidth:1.8,borderColor:color('text/secondary'),borderRadius:7},
  stem:{position:'absolute',width:7,height:2,top:12,left:10,backgroundColor:color('text/secondary'),transform:[{rotate:'45deg'}]},
  search:{flex:1,minHeight:44,paddingVertical:8,paddingRight:12,fontFamily:'Pretendard-Regular',fontSize:15,color:color('text/primary')},
  chips:{gap:4,paddingHorizontal:20,paddingBottom:2},
  chipTarget:{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'},
  chip:{paddingHorizontal:13,paddingVertical:5,borderRadius:20,backgroundColor:color('bg/subtle')},
  chipLabel:{fontFamily:'Pretendard-Medium',fontSize:12,lineHeight:18,color:color('text/secondary')},
  activeLabel:{color:color('text/on-brand')},
  active:{backgroundColor:color('brand/solid')},
  sheet:{
    position:'absolute',left:0,right:0,bottom:0, borderTopLeftRadius:28, borderTopRightRadius:28,
    backgroundColor:color('bg/surface'),
    boxShadow:'0px -4px 20px rgba(18,24,12,0.12)',
  },
  handleArea:{paddingHorizontal:20,paddingTop:10,paddingBottom:14},handle:{width:36,height:4,borderRadius:2,backgroundColor:color('border/input'),alignSelf:'center',marginBottom:12},
  title:{fontSize:20,fontFamily:'Pretendard-Bold',color:color('text/primary')},count:{color:color('brand/text'),fontSize:15},list:{paddingHorizontal:20},
  rowHeading:{flexDirection:'row',alignItems:'center',gap:12},
  chevron:{fontFamily:'Pretendard-Regular',fontSize:24,color:color('text/secondary')},
  row:{gap:5,paddingVertical:16,borderTopWidth:StyleSheet.hairlineWidth,borderColor:color('border/default')},
  name:{fontSize:17,fontFamily:'Pretendard-SemiBold',color:color('text/primary')},meta:{fontFamily:'Pretendard-Regular',fontSize:14,color:color('text/secondary'),lineHeight:21},
});
}
const styles = {light:makeStyles('light'), dark:makeStyles('dark')};
