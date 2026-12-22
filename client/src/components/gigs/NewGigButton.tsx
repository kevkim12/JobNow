import { PlusOutlined } from "@ant-design/icons";
import { message } from "antd";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import GigFormModal from "./GigFormModal";

export default function NewGigButton({ onSaved }: { onSaved: () => void }) {
  const { isLoggedIn } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const start = () => {
    if (isLoggedIn) {
      setOpen(true);
      return;
    }
    message.info("Please log in to post a gig.");
    navigate("/login", { state: { from: location.pathname } });
  };

  return (
    <>
      <button type="button" className="primary-action" onClick={start}>
        <PlusOutlined />
        Post a gig
      </button>
      <GigFormModal open={open} onClose={() => setOpen(false)} onSaved={onSaved} />
    </>
  );
}
