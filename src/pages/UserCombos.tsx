import Icon from '../components/Icon';
import { Link } from 'react-router-dom';
import BackButton from '../components/BackButton';
import SharedCombosPanel from '../components/sharedCombo/SharedCombosPanel';

/**
 * 사용자 콤보·셋업 — 기술 탭의 "셋업·콤보" 보기와 같은 목록이다.
 * 기술 탭으로 합쳤지만 이 주소로 들어온 링크가 많으므로 페이지는 그대로 둔다.
 */
export default function UserCombos() {
  return (
    <div className="page">
      <div className="container">
        <BackButton />
        <div className="breadcrumb">
          <Link to="/">홈</Link>
          <span>/</span>
          <Link to="/techniques">전체 기술</Link>
          <span>/</span>
          <span>사용자 콤보·셋업</span>
        </div>
        <div className="section-title">
          <h2><Icon name="users" /> 사용자 콤보·셋업</h2>
          <Link to="/techniques?view=combos" className="see-all">
            기술 탭에서 보기 →
          </Link>
        </div>
        <p className="video-status-message" style={{ marginTop: -8 }}>
          사용자들이 직접 만들어 공유한 콤보와 셋업입니다. 마음에 들면 <Icon name="heart-filled" label="하트" />를 눌러 주세요 — 하트가 많을수록 인기 순위에 올라가고, 내가 자주 보는 목적의 콤보가 맞춤 추천 맨 위에 옵니다. 공유는 <Link to="/combos">콤보 북</Link>·<Link to="/tactics">전술 셋업</Link>의 "공유" 버튼으로 할 수 있습니다.
        </p>
        <SharedCombosPanel />
      </div>
    </div>
  );
}
