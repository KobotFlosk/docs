// One outstanding read. Use the sending object's key to select a specific controller.
integer KORI = -757982;
key controller = NULL_KEY;
integer paletteMode = FALSE;
integer listener;
string requestHandle;
key responder;
integer expected;
integer received;
list chunks;

finish(string message)
{
    llSetTimerEvent(0.0);
    if (listener) llListenRemove(listener);
    listener = 0;
    requestHandle = "";
    responder = NULL_KEY;
    chunks = [];
    expected = 0;
    received = 0;
    if (message != "") llOwnerSay(message);
}

showReport(string report)
{
    if (llJsonValueType(report, []) != JSON_OBJECT)
    {
        llOwnerSay("Invalid report. Try a smaller read.");
        return;
    }
    if (paletteMode)
    {
        string color = llJsonGetValue(report, ["colors", "color"]);
        if (llJsonValueType(report, ["colors", "color"]) != JSON_STRING ||
            llJsonValueType(report, ["subsystems"]) != JSON_ARRAY)
        {
            llOwnerSay("Missing palette or subsystem list.");
            return;
        }
        llOwnerSay("Primary color: " + color);
        integer i = 0;
        while (llJsonValueType(report, ["subsystems", i]) == JSON_OBJECT)
        {
            string label = llJsonGetValue(report, ["subsystems", i, "name"]);
            string running = llJsonValueType(report, ["subsystems", i, "running"]);
            if (label != JSON_INVALID)
            {
                if (running == JSON_TRUE) llOwnerSay(label + ": running");
                else if (running == JSON_FALSE) llOwnerSay(label + ": stopped");
            }
            ++i;
        }
        return;
    }
    list path = ["power", "source"];
    if (llJsonValueType(report, path + ["powerType"]) != JSON_STRING ||
        llJsonValueType(report, path + ["charge"]) != JSON_NUMBER ||
        llJsonValueType(report, path + ["chargeCapacity"]) != JSON_NUMBER)
    {
        llOwnerSay("No complete source reading. Check the power device.");
        return;
    }
    llOwnerSay(llJsonGetValue(report, path + ["powerType"]) + ": " +
        llJsonGetValue(report, path + ["charge"]) + " / " +
        llJsonGetValue(report, path + ["chargeCapacity"]) + " J");
}

default
{
    touch_start(integer count)
    {
        key owner = llGetOwner();
        if (llDetectedKey(0) != owner) return;
        finish("");
        requestHandle = llGetSubString((string)llGenerateKey(), 0, 11);
        string fields = "[{\"power\":{\"include\":[\"source\"]}}]";
        if (paletteMode) fields = "[\"colors\",\"subsystems\"]";
        string request = llList2Json(JSON_OBJECT, [
            "id", llGetSubString((string)owner, -12, -1),
            "handle", requestHandle, "size", 128, "fetch", fields
        ]);
        key target = owner;
        if (controller != NULL_KEY) target = controller;
        listener = llListen(KORI + 1, "", controller, "");
        llSetTimerEvent(15.0);
        llRegionSayTo(target, KORI, request);
    }

    listen(integer channel, string name, key sender, string message)
    {
        if (requestHandle == "" || llGetOwnerKey(sender) != llGetOwner()) return;
        if (controller != NULL_KEY && sender != controller) return;
        if (responder != NULL_KEY && sender != responder) return;
        if (llJsonGetValue(message, ["handle"]) != requestHandle) return;
        responder = sender;
        string errorType = llJsonGetValue(message, ["type"]);
        if (errorType == "FORBIDDEN" || errorType == "BAD_REQUEST")
        {
            finish("Kori returned " + errorType);
            return;
        }
        string status = llJsonGetValue(message, ["status"]);
        string total = llJsonGetValue(message, ["size"]);
        string index = llJsonGetValue(message, ["part"]);
        string data = llJsonGetValue(message, ["data"]);
        if (llJsonValueType(message, ["data"]) != JSON_STRING || data == "")
        {
            finish("Missing data.");
            return;
        }
        if (total == JSON_INVALID && index == JSON_INVALID)
        {
            if (expected == 0 && status == "200") showReport(data);
            else llOwnerSay("Unexpected single-part reply.");
            finish("");
            return;
        }
        integer n = (integer)total;
        integer part = (integer)index;
        if ((string)n != total || (string)part != index ||
            n < 2 || n > 64 || part < 1 || part > n ||
            (expected != 0 && n != expected) ||
            (part < n && status != "206") || (part == n && status != "200"))
        {
            finish("Invalid reply or too many parts. Request fewer fields.");
            return;
        }
        if (!expected)
        {
            expected = n;
            while (llGetListLength(chunks) < n) chunks += [""];
        }
        integer slot = part - 1;
        string prior = llList2String(chunks, slot);
        if (prior != "")
        {
            if (prior != data) finish("Conflicting copies of a part.");
            return;
        }
        chunks = llListReplaceList(chunks, [data], slot, slot);
        ++received;
        if (received == expected)
        {
            string report = llDumpList2String(chunks, "");
            finish("");
            showReport(report);
        }
    }

    timer()
    {
        if (requestHandle != "") finish("Reply incomplete. Check range and retry.");
    }

    changed(integer flags)
    {
        if (flags & CHANGED_OWNER) llResetScript();
    }
}
